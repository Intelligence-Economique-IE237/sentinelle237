"""Configuration du service de recommandation (variables d'environnement)."""
from __future__ import annotations

import os
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def _clean_database_url(url: str) -> str:
    """Retire les paramètres propres à Prisma (schema, connection_limit…) que libpq refuse."""
    if not url:
        return url
    parts = urlsplit(url)
    allowed = {"sslmode", "sslrootcert", "sslcert", "sslkey", "connect_timeout", "application_name", "options"}
    query = [(k, v) for k, v in parse_qsl(parts.query) if k in allowed]
    scheme = "postgresql" if parts.scheme in ("postgres", "postgresql") else parts.scheme
    return urlunsplit((scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except ValueError:
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, default))
    except ValueError:
        return default


DATABASE_URL = _clean_database_url(os.getenv("DATABASE_URL", ""))
# Jeton partagé avec l'API Node (en-tête X-Reco-Token). Vide = pas de contrôle (dev uniquement).
RECO_TOKEN = os.getenv("RECO_TOKEN", "")

# Modèle d'embeddings local (ONNX, CPU) — multilingue FR/EN, 384 dimensions
EMBEDDER = os.getenv("RECO_EMBEDDER", "fastembed")  # fastembed | hashing (tests)
EMBED_MODEL = os.getenv("RECO_EMBED_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
EMBED_DIM = _int("RECO_EMBED_DIM", 384)
MODEL_CACHE = os.getenv("RECO_MODEL_CACHE", "/models")
EMBED_BATCH = _int("RECO_EMBED_BATCH", 64)
EMBED_EVERY_SECONDS = _int("RECO_EMBED_EVERY_SECONDS", 120)

# Fenêtres temporelles
CANDIDATE_HOURS = _int("RECO_CANDIDATE_HOURS", 72)          # articles candidats récents
FALLBACK_DAYS = _int("RECO_FALLBACK_DAYS", 14)               # élargissement si trop peu d'articles
HISTORY_DAYS = _int("RECO_HISTORY_DAYS", 120)                # historique pris en compte pour les profils
MAX_FOLLOWED_CANDIDATES = _int("RECO_MAX_FOLLOWED", 600)
MAX_DISCOVERY_CANDIDATES = _int("RECO_MAX_DISCOVERY", 150)
DISCOVERY_EVERY = _int("RECO_DISCOVERY_EVERY", 7)            # 1 découverte toutes les 7 cartes (~15 %)
MAX_LIST = _int("RECO_MAX_LIST", 400)
CACHE_TTL_SECONDS = _int("RECO_CACHE_TTL", 600)

# Étiquetage des signaux
READ_MS = _int("RECO_READ_MS", 15000)   # lecture ≥ 15 s = intérêt
SKIP_MS = _int("RECO_SKIP_MS", 2500)    # passé en < 2,5 s = désintérêt
SEEN_PENALTY = _float("RECO_SEEN_PENALTY", 0.35)

# Entraînement
MIN_SAMPLES = _int("RECO_MIN_SAMPLES", 150)
MIN_PER_CLASS = _int("RECO_MIN_PER_CLASS", 20)
TRAIN_HOUR = _int("RECO_TRAIN_HOUR", 3)
TRAIN_MINUTE = _int("RECO_TRAIN_MINUTE", 30)
TIMEZONE = os.getenv("RECO_TIMEZONE", "Africa/Douala")
SCHEDULER_ENABLED = os.getenv("RECO_SCHEDULER", "1") != "0"
