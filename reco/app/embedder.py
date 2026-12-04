"""Transformation des articles en vecteurs (embeddings), entièrement en local.

Par défaut : modèle open source multilingue `paraphrase-multilingual-MiniLM-L12-v2`
(ONNX quantifié via fastembed, ~220 Mo, CPU). Aucune donnée ne sort du serveur.
`RECO_EMBEDDER=hashing` active un encodeur de secours sans téléchargement (tests).
"""
from __future__ import annotations

import html
import logging
import re
import threading

import numpy as np

from . import config, db

log = logging.getLogger("reco.embedder")

_TAG = re.compile(r"<[^>]+>")
_SPACE = re.compile(r"\s+")


def article_text(titre: str | None, description: str | None) -> str:
    desc = _SPACE.sub(" ", html.unescape(_TAG.sub(" ", description or ""))).strip()
    titre = _SPACE.sub(" ", (titre or "").strip())
    return f"{titre}. {desc[:600]}".strip(". ").strip() or titre


class _HashingEmbedder:
    """Encodeur déterministe (sac de mots haché + projection aléatoire fixe) : tests hors ligne."""

    name = "hashing-test"

    def __init__(self, dim: int) -> None:
        from sklearn.feature_extraction.text import HashingVectorizer

        self.vec = HashingVectorizer(n_features=4096, ngram_range=(1, 2), alternate_sign=False, norm="l2")
        rng = np.random.default_rng(237)
        self.proj = rng.standard_normal((4096, dim)).astype(np.float32) / np.sqrt(dim)

    def embed(self, texts: list[str]) -> np.ndarray:
        x = self.vec.transform(texts) @ self.proj
        return np.asarray(x, dtype=np.float32)


class _FastEmbedder:
    def __init__(self, model: str) -> None:
        from fastembed import TextEmbedding

        self.name = model
        self.model = TextEmbedding(model_name=model, cache_dir=config.MODEL_CACHE, threads=2)

    def embed(self, texts: list[str]) -> np.ndarray:
        return np.asarray(list(self.model.embed(texts, batch_size=32)), dtype=np.float32)


_embedder = None
_lock = threading.Lock()


def get_embedder():
    global _embedder
    with _lock:
        if _embedder is None:
            if config.EMBEDDER == "hashing":
                _embedder = _HashingEmbedder(config.EMBED_DIM)
            else:
                _embedder = _FastEmbedder(config.EMBED_MODEL)
            log.info("Encodeur chargé : %s", _embedder.name)
        return _embedder


def normalize(x: np.ndarray) -> np.ndarray:
    n = np.linalg.norm(x, axis=-1, keepdims=True)
    return x / np.where(n == 0, 1, n)


def purge_other_models() -> int:
    """Si le modèle d'embeddings change, les anciens vecteurs ne sont plus comparables : on les efface."""
    name = get_embedder().name
    with db.conn() as c:
        cur = c.execute("DELETE FROM reco_article_embeddings WHERE modele <> %s", (name,))
        return cur.rowcount or 0


_job_lock = threading.Lock()


def embed_pending(limit: int | None = None) -> int:
    """Encode les articles récents qui n'ont pas encore de vecteur (les plus récents d'abord)."""
    if not _job_lock.acquire(blocking=False):
        return 0
    try:
        enc = get_embedder()
        total = 0
        remaining = limit if limit is not None else config.EMBED_BATCH * 8
        while remaining > 0:
            batch = min(config.EMBED_BATCH, remaining)
            with db.conn() as c:
                rows = c.execute(
                    """
                    SELECT a.id_article, a.titre, a.description
                    FROM articles a
                    LEFT JOIN reco_article_embeddings e ON e.article_id = a.id_article
                    WHERE e.article_id IS NULL
                      AND COALESCE(a.date_publication, a."createdAt") > now() - make_interval(days => %s)
                    ORDER BY COALESCE(a.date_publication, a."createdAt") DESC
                    LIMIT %s
                    """,
                    (max(config.FALLBACK_DAYS, 30), batch),
                ).fetchall()
            if not rows:
                break
            vectors = normalize(enc.embed([article_text(r["titre"], r["description"]) for r in rows]))
            with db.conn() as c:
                with c.cursor() as cur:
                    cur.executemany(
                        "INSERT INTO reco_article_embeddings (article_id, embedding, modele) VALUES (%s, %s, %s) "
                        "ON CONFLICT (article_id) DO NOTHING",
                        [(r["id_article"], v, enc.name) for r, v in zip(rows, vectors)],
                    )
            total += len(rows)
            remaining -= len(rows)
            if len(rows) < batch:
                break
        if total:
            log.info("%d article(s) encodé(s)", total)
        return total
    finally:
        _job_lock.release()
