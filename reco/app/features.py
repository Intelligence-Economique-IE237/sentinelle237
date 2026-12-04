"""Signaux de lecture → étiquettes, profil du veilleur et variables du modèle.

Le même code sert à l'entraînement (profil reconstruit pas à pas, sans regarder le futur)
et au classement en direct (profil complet au moment de la requête).
"""
from __future__ import annotations

import math
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone

import numpy as np

from . import config, db

FEATURES = ["sim_pos", "sim_neg", "src_aff", "cat_aff", "suivi", "epingle", "fraicheur", "popularite", "image"]

# Poids de départ, utilisés tant que le modèle n'a pas assez de données pour apprendre les siens
DEFAULT_WEIGHTS = {
    "sim_pos": 2.2,
    "sim_neg": -1.6,
    "src_aff": 1.6,
    "cat_aff": 1.1,
    "suivi": 0.8,
    "epingle": 0.6,
    "fraicheur": 1.6,
    "popularite": 0.5,
    "image": 0.2,
}
DEFAULT_INTERCEPT = -1.2

POSITIVE_REACTIONS = {"aime", "pertinent"}


@dataclass
class Pair:
    """Un couple (veilleur, article) avec son étiquette : 1 = intérêt, 0 = désintérêt."""

    user_id: str
    article_id: str
    label: int
    weight: float  # force du signal pour le profil (réaction explicite > lecture implicite)
    ts: datetime


def label_pairs(rows: list[dict]) -> list[Pair]:
    """Regroupe les événements bruts par couple et en déduit une étiquette.

    Priorité : réaction explicite > partage / à lire plus tard > lecture longue > passage rapide.
    Les cas ambigus (lecture de 3 à 15 s, simple ouverture) ne sont pas étiquetés.
    """
    by_pair: dict[tuple[str, str], dict] = defaultdict(
        lambda: {"reaction": None, "fav": False, "share": False, "read": 0, "skip": None, "ts": None}
    )
    for r in rows:
        p = by_pair[(r["user_id"], r["article_id"])]
        ts = r["ts"]
        if ts is not None and (p["ts"] is None or ts < p["ts"]):
            p["ts"] = ts
        kind = r["kind"]
        if kind in ("aime", "pertinent", "pas_interesse"):
            p["reaction"] = kind
        elif kind == "favori":
            p["fav"] = True
        elif kind == "partage":
            p["share"] = True
        elif kind == "lecture":
            p["read"] = max(p["read"], r.get("duree_ms") or 0)
        elif kind == "passe":
            d = r.get("duree_ms")
            d = d if d is not None else 0
            p["skip"] = d if p["skip"] is None else min(p["skip"], d)

    pairs: list[Pair] = []
    for (uid, aid), p in by_pair.items():
        if p["ts"] is None:
            continue
        if p["reaction"] in POSITIVE_REACTIONS:
            pairs.append(Pair(uid, aid, 1, 1.5, p["ts"]))
        elif p["reaction"] == "pas_interesse":
            pairs.append(Pair(uid, aid, 0, 1.5, p["ts"]))
        elif p["share"] or p["fav"]:
            pairs.append(Pair(uid, aid, 1, 1.2, p["ts"]))
        elif p["read"] >= config.READ_MS:
            pairs.append(Pair(uid, aid, 1, 1.0, p["ts"]))
        elif p["skip"] is not None and p["skip"] < config.SKIP_MS and p["read"] < 3000:
            pairs.append(Pair(uid, aid, 0, 0.6, p["ts"]))
    pairs.sort(key=lambda x: x.ts)
    return pairs


def fetch_events(user_id: str | None = None) -> list[dict]:
    """Événements bruts (réactions, à lire plus tard, signaux), après la dernière réinitialisation."""
    has_reset = db.has_column("users", "reco_reset_at")
    reset = 'AND (u.reco_reset_at IS NULL OR {ts} >= u.reco_reset_at)' if has_reset else ""
    user_filter = "AND x.user_id = %(uid)s" if user_id else ""
    q = f"""
        SELECT x.user_id, x.article_id, x.reaction::text AS kind, NULL::int AS duree_ms, x.reaction_at AS ts
        FROM article_interactions x JOIN users u ON u.id_user = x.user_id
        WHERE x.reaction IS NOT NULL AND x.reaction_at IS NOT NULL
          AND x.reaction_at > now() - make_interval(days => %(days)s) {user_filter} {reset.format(ts='x.reaction_at')}
        UNION ALL
        SELECT x.user_id, x.article_id, 'favori', NULL, x."updatedAt"
        FROM article_interactions x JOIN users u ON u.id_user = x.user_id
        WHERE x.favori AND x."updatedAt" > now() - make_interval(days => %(days)s) {user_filter} {reset.format(ts='x."updatedAt"')}
        UNION ALL
        SELECT x.user_id, x.article_id, x.type::text, x.duree_ms, x."createdAt"
        FROM article_signals x JOIN users u ON u.id_user = x.user_id
        WHERE x.type::text IN ('lecture', 'passe', 'partage')
          AND x."createdAt" > now() - make_interval(days => %(days)s) {user_filter} {reset.format(ts='x."createdAt"')}
    """
    with db.conn() as c:
        return c.execute(q, {"days": config.HISTORY_DAYS, "uid": user_id}).fetchall()


ARTICLE_COLUMNS = """
    a.id_article, a.flux_id, f.nom AS flux_nom, a.image,
    COALESCE(cf.code, a.categorie::text) AS cat, COALESCE(cf.libelle, a.categorie::text) AS cat_libelle,
    COALESCE(a.date_publication, a."createdAt") AS publie_at, e.embedding
"""
ARTICLE_JOINS = """
    JOIN flux f ON f.id_flux = a.flux_id
    LEFT JOIN categories_flux cf ON cf.id_categorie = f.categorie_id
    LEFT JOIN reco_article_embeddings e ON e.article_id = a.id_article
"""


def fetch_articles(ids: list[str]) -> dict[str, dict]:
    if not ids:
        return {}
    with db.conn() as c:
        rows = c.execute(
            f"SELECT {ARTICLE_COLUMNS} FROM articles a {ARTICLE_JOINS} WHERE a.id_article = ANY(%s)", (ids,)
        ).fetchall()
    return {r["id_article"]: r for r in rows}


@dataclass
class UserState:
    """Profil d'intérêt d'un veilleur, mis à jour événement par événement."""

    dim: int
    pos_sum: np.ndarray = None  # type: ignore[assignment]
    neg_sum: np.ndarray = None  # type: ignore[assignment]
    pos_w: float = 0.0
    neg_w: float = 0.0
    src: dict[str, list[float]] = field(default_factory=lambda: defaultdict(lambda: [0.0, 0.0]))
    cat: dict[str, list[float]] = field(default_factory=lambda: defaultdict(lambda: [0.0, 0.0]))
    n_pos: int = 0
    n_neg: int = 0

    def __post_init__(self) -> None:
        self.pos_sum = np.zeros(self.dim, dtype=np.float32)
        self.neg_sum = np.zeros(self.dim, dtype=np.float32)

    def update(self, art: dict, label: int, weight: float) -> None:
        v = as_array(art.get("embedding"))
        idx = 0 if label == 1 else 1
        if label == 1:
            self.n_pos += 1
        else:
            self.n_neg += 1
        if v is not None:
            if label == 1:
                self.pos_sum += weight * v
                self.pos_w += weight
            else:
                self.neg_sum += weight * v
                self.neg_w += weight
        self.src[art["flux_id"]][idx] += weight
        if art.get("cat"):
            self.cat[art["cat"]][idx] += weight

    @property
    def pos_mean(self) -> np.ndarray | None:
        return _unit(self.pos_sum) if self.pos_w > 0 else None

    @property
    def neg_mean(self) -> np.ndarray | None:
        return _unit(self.neg_sum) if self.neg_w > 0 else None


def as_array(emb) -> np.ndarray | None:
    """Vecteur pgvector (ou liste) → tableau numpy."""
    if emb is None:
        return None
    if hasattr(emb, "to_numpy"):
        emb = emb.to_numpy()
    return np.asarray(emb, dtype=np.float32)


def _unit(v: np.ndarray) -> np.ndarray | None:
    n = float(np.linalg.norm(v))
    return v / n if n > 0 else None


def _aff(counts: list[float] | None) -> float:
    if not counts:
        return 0.0
    p, n = counts
    return (p - n) / (p + n + 2.0)


def featurize(
    state: UserState,
    art: dict,
    at: datetime,
    followed: set[str],
    pinned: set[str],
    popularity: float,
    pos_mean: np.ndarray | None = None,
    neg_mean: np.ndarray | None = None,
) -> list[float]:
    v = as_array(art.get("embedding"))
    sim_pos = sim_neg = 0.0
    if v is not None:
        if pos_mean is not None:
            sim_pos = float(v @ pos_mean)
        if neg_mean is not None:
            sim_neg = float(v @ neg_mean)
    publie = art.get("publie_at") or at
    if publie.tzinfo is None:
        publie = publie.replace(tzinfo=timezone.utc)
    age_h = max(0.0, (at - publie).total_seconds() / 3600.0)
    return [
        sim_pos,
        sim_neg,
        _aff(state.src.get(art["flux_id"])),
        _aff(state.cat.get(art["cat"])) if art.get("cat") else 0.0,
        1.0 if art["flux_id"] in followed else 0.0,
        1.0 if art["flux_id"] in pinned else 0.0,
        math.exp(-age_h / 36.0),
        min(1.5, math.log1p(popularity) / math.log1p(20)),
        1.0 if art.get("image") else 0.0,
    ]


def fetch_follows(user_ids: list[str] | None = None) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    """Flux suivis et épinglés, par veilleur."""
    followed: dict[str, set[str]] = defaultdict(set)
    pinned: dict[str, set[str]] = defaultdict(set)
    where = "WHERE user_id = ANY(%s)" if user_ids else ""
    args = (user_ids,) if user_ids else ()
    with db.conn() as c:
        for r in c.execute(f"SELECT user_id, flux_id FROM user_flux {where}", args).fetchall():
            followed[r["user_id"]].add(r["flux_id"])
        for r in c.execute(f"SELECT user_id, flux_id FROM flux_epingles {where}", args).fetchall():
            pinned[r["user_id"]].add(r["flux_id"])
    return followed, pinned
