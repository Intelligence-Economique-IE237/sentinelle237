"""Construction du fil « Pour toi » d'un veilleur."""
from __future__ import annotations

import threading
import time
from datetime import datetime, timezone

import numpy as np

from . import config, db
from .features import ARTICLE_COLUMNS, ARTICLE_JOINS, FEATURES, UserState, featurize, fetch_articles, fetch_events, label_pairs
from .ranker import active_model

# Raisons affichées dans le badge « Pourquoi cet article ? »
REASONS = {
    "sim_pos": "Proche d’articles que tu as aimés",
    "src_aff": "Tu lis souvent {flux}",
    "cat_aff": "Tu t’intéresses à {categorie}",
    "epingle": "Source épinglée",
    "fraicheur": "Tout juste publié",
    "popularite": "Apprécié par d’autres veilleurs",
    "suivi": "De tes sources suivies",
}
EXPLAINABLE = ["sim_pos", "src_aff", "cat_aff", "epingle", "fraicheur", "popularite"]

_cache: dict[str, tuple[float, dict]] = {}
_cache_lock = threading.Lock()


def reset_user(user_id: str) -> None:
    with _cache_lock:
        _cache.pop(user_id, None)


def _user_context(user_id: str) -> dict:
    with db.conn() as c:
        followed = {r["flux_id"] for r in c.execute("SELECT flux_id FROM user_flux WHERE user_id = %s", (user_id,))}
        pinned = {r["flux_id"] for r in c.execute("SELECT flux_id FROM flux_epingles WHERE user_id = %s", (user_id,))}
        hidden = {
            r["article_id"]
            for r in c.execute(
                "SELECT article_id FROM article_interactions WHERE user_id = %s AND reaction = 'pas_interesse'",
                (user_id,),
            )
        }
        seen = {
            r["article_id"]
            for r in c.execute(
                """
                SELECT article_id FROM article_interactions WHERE user_id = %(u)s AND (lu OR reaction IS NOT NULL)
                UNION
                SELECT article_id FROM article_signals
                WHERE user_id = %(u)s AND type::text IN ('lecture', 'passe') AND "createdAt" > now() - interval '14 days'
                """,
                {"u": user_id},
            )
        }
    return {"followed": followed, "pinned": pinned, "hidden": hidden, "seen": seen}


def _build_state(user_id: str) -> UserState:
    pairs = label_pairs(fetch_events(user_id))
    arts = fetch_articles(list({p.article_id for p in pairs}))
    st = UserState(config.EMBED_DIM)
    for p in pairs:
        a = arts.get(p.article_id)
        if a is not None:
            st.update(a, p.label, p.weight)
    return st


def _candidates(ctx: dict, pos_mean: np.ndarray | None) -> tuple[list[dict], list[dict]]:
    """Articles de mes flux (récents) + découvertes issues du catalogue public (flux suggérés)."""
    followed = list(ctx["followed"])
    main: list[dict] = []
    with db.conn() as c:
        if followed:
            for days in (config.CANDIDATE_HOURS / 24.0, float(config.FALLBACK_DAYS)):
                main = c.execute(
                    f"""
                    SELECT {ARTICLE_COLUMNS} FROM articles a {ARTICLE_JOINS}
                    WHERE a.flux_id = ANY(%s)
                      AND COALESCE(a.date_publication, a."createdAt") > now() - make_interval(secs => %s)
                      AND COALESCE(a.date_publication, a."createdAt") <= now() + interval '1 hour'
                    ORDER BY COALESCE(a.date_publication, a."createdAt") DESC
                    LIMIT %s
                    """,
                    (followed, days * 86400, config.MAX_FOLLOWED_CANDIDATES),
                ).fetchall()
                if len(main) >= 40:
                    break

        # Découvertes : uniquement des flux du catalogue (jamais les sources privées d'autres veilleurs)
        window = "COALESCE(a.date_publication, a.\"createdAt\") > now() - make_interval(secs => %(secs)s)"
        params = {
            "followed": followed,
            "secs": config.CANDIDATE_HOURS * 3600,
            "lim": config.MAX_DISCOVERY_CANDIDATES,
        }
        if pos_mean is not None:
            params["vec"] = pos_mean.astype(np.float32)
            discovery = c.execute(
                f"""
                SELECT {ARTICLE_COLUMNS} FROM articles a {ARTICLE_JOINS}
                WHERE f.is_suggestion AND NOT (a.flux_id = ANY(%(followed)s)) AND e.embedding IS NOT NULL AND {window}
                ORDER BY e.embedding <=> %(vec)s
                LIMIT %(lim)s
                """,
                params,
            ).fetchall()
        else:
            discovery = c.execute(
                f"""
                SELECT {ARTICLE_COLUMNS} FROM articles a {ARTICLE_JOINS}
                LEFT JOIN (
                    SELECT article_id, count(*) AS n FROM article_interactions
                    WHERE reaction IN ('aime', 'pertinent') OR favori GROUP BY article_id
                ) pop ON pop.article_id = a.id_article
                WHERE f.is_suggestion AND NOT (a.flux_id = ANY(%(followed)s)) AND {window}
                ORDER BY COALESCE(pop.n, 0) DESC, COALESCE(a.date_publication, a."createdAt") DESC
                LIMIT %(lim)s
                """,
                params,
            ).fetchall()
    hidden = ctx["hidden"]
    return [a for a in main if a["id_article"] not in hidden], [a for a in discovery if a["id_article"] not in hidden]


def _popularity(ids: list[str]) -> dict[str, int]:
    if not ids:
        return {}
    with db.conn() as c:
        rows = c.execute(
            """
            SELECT article_id, count(*) AS n FROM article_interactions
            WHERE article_id = ANY(%s) AND (reaction IN ('aime', 'pertinent') OR favori)
            GROUP BY article_id
            """,
            (ids,),
        ).fetchall()
    return {r["article_id"]: int(r["n"]) for r in rows}


def _reason(contrib: dict[str, float], art: dict, decouverte: bool) -> dict:
    best = max(EXPLAINABLE, key=lambda k: contrib[k])
    code = best if contrib[best] >= 0.15 else ("fraicheur" if decouverte else "suivi")
    texte = REASONS[code].format(flux=art["flux_nom"], categorie=(art.get("cat_libelle") or "ce thème"))
    if decouverte:
        texte = f"Découverte · {texte}"
    return {"code": code, "texte": texte}


def _score(items: list[dict], st: UserState, ctx: dict, now: datetime, pos_mean, neg_mean) -> list[dict]:
    if not items:
        return []
    model = active_model()
    pop = _popularity([a["id_article"] for a in items])
    X = np.asarray(
        [featurize(st, a, now, ctx["followed"], ctx["pinned"], pop.get(a["id_article"], 0), pos_mean, neg_mean) for a in items],
        dtype=np.float64,
    )
    scores = model.score(X)
    out = []
    for a, x, s in zip(items, X, scores):
        seen = a["id_article"] in ctx["seen"]
        contrib = {f: float(model.w[i] * x[i]) for i, f in enumerate(FEATURES)}
        # « Tu lis souvent… » seulement après au moins 2 signaux positifs sur la source / le thème
        if st.src.get(a["flux_id"], [0, 0])[0] < 2:
            contrib["src_aff"] = 0.0
        if not a.get("cat") or st.cat.get(a["cat"], [0, 0])[0] < 2:
            contrib["cat_aff"] = 0.0
        out.append({"art": a, "score": float(s) * (config.SEEN_PENALTY if seen else 1.0), "contrib": contrib, "vu": seen})
    out.sort(key=lambda r: r["score"], reverse=True)
    return out


def _diversify(ranked: list[dict]) -> list[dict]:
    """Évite d'enchaîner les articles d'une même source (au plus 1 sur 3 cartes consécutives)."""
    result: list[dict] = []
    pool = list(ranked)
    while pool:
        recent = {r["art"]["flux_id"] for r in result[-2:]}
        idx = next((i for i, r in enumerate(pool[:25]) if r["art"]["flux_id"] not in recent), 0)
        result.append(pool.pop(idx))
    return result


def build_feed(user_id: str) -> dict:
    now = datetime.now(timezone.utc)
    ctx = _user_context(user_id)
    st = _build_state(user_id)
    pos_mean, neg_mean = st.pos_mean, st.neg_mean
    main, discovery = _candidates(ctx, pos_mean)
    main_ids = {a["id_article"] for a in main}
    discovery = [a for a in discovery if a["id_article"] not in main_ids]

    ranked_main = _diversify(_score(main, st, ctx, now, pos_mean, neg_mean))
    ranked_disc = [r for r in _score(discovery, st, ctx, now, pos_mean, neg_mean) if not r["vu"]]

    feed: list[dict] = []
    mi = di = 0
    while (mi < len(ranked_main) or di < len(ranked_disc)) and len(feed) < config.MAX_LIST:
        slot_for_discovery = ranked_main == [] or (len(feed) + 1) % config.DISCOVERY_EVERY == 0
        if slot_for_discovery and di < len(ranked_disc):
            r, decouverte = ranked_disc[di], True
            di += 1
        elif mi < len(ranked_main):
            r, decouverte = ranked_main[mi], False
            mi += 1
        else:
            break  # plus d'articles de mes flux : on n'enchaîne pas que des découvertes
        feed.append(
            {
                "article_id": r["art"]["id_article"],
                "score": round(r["score"], 4),
                "decouverte": decouverte,
                "raison": _reason(r["contrib"], r["art"], decouverte),
            }
        )
    model = active_model()
    return {
        "items": feed,
        "modele": model.version,
        "profil": {"positifs": st.n_pos, "negatifs": st.n_neg},
        "genere_at": now.isoformat(),
    }


def recommend(user_id: str, offset: int, limit: int) -> dict:
    """Page du fil. La page 1 recalcule le classement ; les suivantes réutilisent le même
    classement (10 min) pour éviter doublons et trous pendant le défilement."""
    with _cache_lock:
        cached = _cache.get(user_id)
    if offset == 0 or cached is None or time.time() - cached[0] > config.CACHE_TTL_SECONDS:
        feed = build_feed(user_id)
        with _cache_lock:
            _cache[user_id] = (time.time(), feed)
            if len(_cache) > 2000:
                for k in sorted(_cache, key=lambda k: _cache[k][0])[:500]:
                    _cache.pop(k, None)
    else:
        feed = cached[1]
    items = feed["items"]
    return {
        "mode": "reco",
        "modele": feed["modele"],
        "profil": feed["profil"],
        "total": len(items),
        "items": items[offset : offset + limit],
    }
