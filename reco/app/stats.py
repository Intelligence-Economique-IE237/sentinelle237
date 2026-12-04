"""Statistiques de pilotage pour le panneau admin."""
from __future__ import annotations

from . import config, db
from .embedder import get_embedder
from .features import DEFAULT_WEIGHTS
from .ranker import active_model

POSITIVE = f"""(
    (s.type::text = 'reaction' AND s.valeur IN ('aime', 'pertinent'))
    OR s.type::text = 'partage'
    OR (s.type::text = 'lecture' AND s.duree_ms >= {config.READ_MS})
)"""
NEGATIVE = f"""(
    (s.type::text = 'reaction' AND s.valeur = 'pas_interesse')
    OR (s.type::text = 'passe' AND COALESCE(s.duree_ms, 0) < {config.SKIP_MS})
)"""


def _modes(days: int) -> tuple[list[dict], list[dict]]:
    if not db.has_column("article_signals", "classement"):
        return [], []
    with db.conn() as c:
        par_mode = c.execute(
            f"""
            SELECT COALESCE(s.classement, 'chrono') AS mode,
                   count(*) AS signaux,
                   count(*) FILTER (WHERE {POSITIVE}) AS positifs,
                   count(*) FILTER (WHERE {NEGATIVE}) AS negatifs,
                   round(avg(s.duree_ms) FILTER (WHERE s.type::text = 'lecture'))::int AS lecture_moy_ms,
                   count(DISTINCT s.user_id) AS veilleurs
            FROM article_signals s
            WHERE s."createdAt" > now() - make_interval(days => %s)
            GROUP BY 1 ORDER BY 1
            """,
            (days,),
        ).fetchall()
        par_jour = c.execute(
            f"""
            SELECT to_char(date_trunc('day', s."createdAt" AT TIME ZONE %s), 'YYYY-MM-DD') AS jour,
                   CASE WHEN COALESCE(s.classement, 'chrono') = 'chrono' THEN 'chrono' ELSE 'reco' END AS mode,
                   count(*) FILTER (WHERE {POSITIVE}) AS positifs,
                   count(*) FILTER (WHERE {POSITIVE} OR {NEGATIVE}) AS juges
            FROM article_signals s
            WHERE s."createdAt" > now() - make_interval(days => %s)
            GROUP BY 1, 2 ORDER BY 1
            """,
            (config.TIMEZONE, days),
        ).fetchall()
    for r in par_mode:
        juges = r["positifs"] + r["negatifs"]
        r["taux_positif"] = round(r["positifs"] / juges, 4) if juges else None
    for r in par_jour:
        r["taux_positif"] = round(r["positifs"] / r["juges"], 4) if r["juges"] else None
    return par_mode, par_jour


def collect(days: int = 14) -> dict:
    model = active_model()
    with db.conn() as c:
        couverture = c.execute(
            """
            SELECT count(*) AS articles, count(e.article_id) AS encodes
            FROM articles a LEFT JOIN reco_article_embeddings e ON e.article_id = a.id_article
            WHERE COALESCE(a.date_publication, a."createdAt") > now() - interval '30 days'
            """
        ).fetchone()
        historique = c.execute(
            """
            SELECT version, entraine_at, n_exemples, n_positifs, metriques, actif
            FROM reco_modeles ORDER BY entraine_at DESC LIMIT 10
            """
        ).fetchall()
        actifs = c.execute(
            """
            SELECT count(DISTINCT user_id) AS n FROM (
                SELECT user_id FROM article_signals WHERE "createdAt" > now() - interval '30 days'
                UNION ALL
                SELECT user_id FROM article_interactions WHERE reaction_at > now() - interval '30 days'
            ) t
            """
        ).fetchone()
    par_mode, par_jour = _modes(days)
    for h in historique:
        h["entraine_at"] = h["entraine_at"].isoformat()
    return {
        "modele": {
            "version": model.version,
            "entraine": model.entraine,
            "poids": model.weights if model.entraine else DEFAULT_WEIGHTS,
            "intercept": model.intercept,
            "encodeur": get_embedder().name,
        },
        "couverture": {
            "articles_30j": couverture["articles"],
            "encodes_30j": couverture["encodes"],
        },
        "veilleurs_actifs_30j": actifs["n"],
        "historique": historique,
        "par_mode": par_mode,
        "par_jour": par_jour,
        "jours": days,
        "seuils": {
            "lecture_ms": config.READ_MS,
            "passe_ms": config.SKIP_MS,
            "min_exemples": config.MIN_SAMPLES,
            "min_par_classe": config.MIN_PER_CLASS,
        },
    }
