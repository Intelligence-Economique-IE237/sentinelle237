"""Ranker : régression logistique entraînée sur les signaux de Sentinelle237.

Choisie pour être explicable : chaque variable a un poids lisible, ce qui alimente
le badge « Pourquoi cet article ? » et les statistiques de l'admin.
"""
from __future__ import annotations

import logging
import threading
import time
from collections import defaultdict
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import numpy as np
from psycopg.types.json import Jsonb

from . import config, db
from .features import (
    DEFAULT_INTERCEPT,
    DEFAULT_WEIGHTS,
    FEATURES,
    UserState,
    featurize,
    fetch_articles,
    fetch_events,
    fetch_follows,
    label_pairs,
)

log = logging.getLogger("reco.ranker")


class Model:
    def __init__(self, weights: dict[str, float], intercept: float, version: str, entraine: bool) -> None:
        self.weights = weights
        self.intercept = intercept
        self.version = version
        self.entraine = entraine
        self.w = np.array([weights.get(f, 0.0) for f in FEATURES], dtype=np.float64)

    def score(self, x: np.ndarray) -> np.ndarray:
        return 1.0 / (1.0 + np.exp(-(x @ self.w + self.intercept)))


DEFAULT_MODEL = Model(DEFAULT_WEIGHTS, DEFAULT_INTERCEPT, "par-defaut", False)

_active: Model | None = None
_loaded_at = 0.0
_lock = threading.Lock()


def active_model() -> Model:
    """Modèle actif, relu en base toutes les 5 minutes."""
    global _active, _loaded_at
    with _lock:
        if _active is None or time.time() - _loaded_at > 300:
            with db.conn() as c:
                row = c.execute(
                    "SELECT version, poids FROM reco_modeles WHERE actif ORDER BY entraine_at DESC LIMIT 1"
                ).fetchone()
            if row:
                p = row["poids"]
                _active = Model(p["weights"], float(p["intercept"]), row["version"], True)
            else:
                _active = DEFAULT_MODEL
            _loaded_at = time.time()
        return _active


def _invalidate() -> None:
    global _active
    with _lock:
        _active = None


def build_dataset() -> tuple[np.ndarray, np.ndarray, np.ndarray, list]:
    """Reconstruit, dans l'ordre chronologique, ce que le modèle « savait » avant chaque signal.

    Pour chaque couple étiqueté, les variables sont calculées avec le profil du veilleur
    tel qu'il était juste avant : pas de fuite d'information du futur vers le passé.
    """
    pairs = label_pairs(fetch_events())
    if not pairs:
        return np.zeros((0, len(FEATURES))), np.zeros(0), np.zeros(0), []
    arts = fetch_articles(list({p.article_id for p in pairs}))
    followed, pinned = fetch_follows()
    states: dict[str, UserState] = {}
    popularity: dict[str, int] = defaultdict(int)
    X, y, w, kept = [], [], [], []
    for p in pairs:
        art = arts.get(p.article_id)
        if art is None:
            continue
        st = states.setdefault(p.user_id, UserState(config.EMBED_DIM))
        at = p.ts if p.ts.tzinfo else p.ts.replace(tzinfo=timezone.utc)
        X.append(
            featurize(st, art, at, followed[p.user_id], pinned[p.user_id], popularity[p.article_id], st.pos_mean, st.neg_mean)
        )
        y.append(p.label)
        w.append(p.weight)
        kept.append(p)
        st.update(art, p.label, p.weight)
        if p.label == 1:
            popularity[p.article_id] += 1
    return np.asarray(X, dtype=np.float64), np.asarray(y), np.asarray(w), kept


_train_lock = threading.Lock()


def train() -> dict:
    """Entraîne un nouveau modèle et l'active s'il est au moins aussi bon que le précédent."""
    if not _train_lock.acquire(blocking=False):
        return {"statut": "en_cours"}
    try:
        from sklearn.linear_model import LogisticRegression
        from sklearn.metrics import roc_auc_score

        t0 = time.time()
        X, y, w, _ = build_dataset()
        n, n_pos = len(y), int(y.sum()) if len(y) else 0
        n_neg = n - n_pos
        base = {"n_exemples": n, "n_positifs": n_pos, "n_negatifs": n_neg}
        if n < config.MIN_SAMPLES or n_pos < config.MIN_PER_CLASS or n_neg < config.MIN_PER_CLASS:
            log.info("Pas assez de données pour entraîner (%s)", base)
            return {
                "statut": "donnees_insuffisantes",
                **base,
                "minimum": {"exemples": config.MIN_SAMPLES, "par_classe": config.MIN_PER_CLASS},
            }

        # Validation temporelle : on apprend sur le passé, on teste sur les 20 % les plus récents
        cut = int(n * 0.8)
        metriques: dict = {}
        if len(set(y[cut:])) == 2 and len(set(y[:cut])) == 2:
            m = LogisticRegression(C=1.0, class_weight="balanced", max_iter=2000)
            m.fit(X[:cut], y[:cut], sample_weight=w[:cut])
            p = m.predict_proba(X[cut:])[:, 1]
            metriques["auc"] = round(float(roc_auc_score(y[cut:], p)), 4)
            pd = DEFAULT_MODEL.score(X[cut:])
            metriques["auc_par_defaut"] = round(float(roc_auc_score(y[cut:], pd)), 4)
            metriques["n_test"] = int(n - cut)

        final = LogisticRegression(C=1.0, class_weight="balanced", max_iter=2000)
        final.fit(X, y, sample_weight=w)
        weights = {f: round(float(c), 4) for f, c in zip(FEATURES, final.coef_[0])}
        intercept = round(float(final.intercept_[0]), 4)
        version = datetime.now(ZoneInfo(config.TIMEZONE)).strftime("v%Y%m%d-%H%M")
        metriques["duree_s"] = round(time.time() - t0, 2)

        # Garde-fou : on n'active pas un modèle moins bon que les poids par défaut
        actif = metriques.get("auc") is None or metriques["auc"] >= metriques.get("auc_par_defaut", 0) - 0.02
        with db.conn() as c:
            if actif:
                c.execute("UPDATE reco_modeles SET actif = false WHERE actif")
            c.execute(
                "INSERT INTO reco_modeles (version, n_exemples, n_positifs, metriques, poids, actif) "
                "VALUES (%s, %s, %s, %s, %s, %s)",
                (version, n, n_pos, Jsonb(metriques), Jsonb({"weights": weights, "intercept": intercept}), actif),
            )
        _invalidate()
        log.info("Modèle %s entraîné (%s), actif=%s", version, metriques, actif)
        return {"statut": "entraine", "version": version, "actif": actif, **base, "metriques": metriques, "poids": weights}
    finally:
        _train_lock.release()
