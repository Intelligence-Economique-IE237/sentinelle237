"""Accès Postgres : pool de connexions, pgvector et tables propres au service (préfixe reco_)."""
from __future__ import annotations

import logging
from contextlib import contextmanager
from typing import Iterator

import psycopg
from pgvector.psycopg import register_vector
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from . import config

log = logging.getLogger("reco.db")

_pool: ConnectionPool | None = None
_columns: dict[tuple[str, str], bool] = {}


def _configure(conn: psycopg.Connection) -> None:
    register_vector(conn)
    conn.row_factory = dict_row


def ensure_schema() -> None:
    """Crée l'extension vector et les tables du service si besoin (idempotent).

    Ces tables appartiennent au service de recommandation : elles ne figurent pas dans
    le schéma Prisma, et `prisma migrate deploy` ne les touche pas.
    """
    with psycopg.connect(config.DATABASE_URL, autocommit=True) as conn:
        conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
        conn.execute(
            f"""
            CREATE TABLE IF NOT EXISTS reco_article_embeddings (
                article_id text PRIMARY KEY REFERENCES articles(id_article) ON DELETE CASCADE,
                embedding  vector({config.EMBED_DIM}) NOT NULL,
                modele     text NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now()
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS reco_article_embeddings_hnsw "
            "ON reco_article_embeddings USING hnsw (embedding vector_cosine_ops)"
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS reco_modeles (
                id          serial PRIMARY KEY,
                version     text NOT NULL,
                entraine_at timestamptz NOT NULL DEFAULT now(),
                n_exemples  integer NOT NULL,
                n_positifs  integer NOT NULL,
                metriques   jsonb NOT NULL,
                poids       jsonb NOT NULL,
                actif       boolean NOT NULL DEFAULT false
            )
            """
        )


def pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        _pool = ConnectionPool(config.DATABASE_URL, min_size=1, max_size=6, configure=_configure, open=True)
    return _pool


@contextmanager
def conn() -> Iterator[psycopg.Connection]:
    with pool().connection() as c:
        yield c


def has_column(table: str, column: str) -> bool:
    """Vérifie (avec cache) qu'une colonne existe : le service reste compatible
    si la migration de l'API n'est pas encore passée."""
    key = (table, column)
    if _columns.get(key):
        return True
    with conn() as c:
        row = c.execute(
            "SELECT 1 FROM information_schema.columns WHERE table_name = %s AND column_name = %s",
            (table, column),
        ).fetchone()
    _columns[key] = row is not None
    return _columns[key]


def close() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None
