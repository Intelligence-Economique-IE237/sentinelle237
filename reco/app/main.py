"""Sentinelle237 — service de recommandation (API interne, appelée uniquement par l'API Node)."""
from __future__ import annotations

import hmac
import logging
import threading
from contextlib import asynccontextmanager

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from fastapi import Depends, FastAPI, Header, HTTPException, Query

from . import config, db, embedder, ranker, recommender, stats

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("reco")

scheduler = BackgroundScheduler(timezone=config.TIMEZONE)


def _startup_jobs() -> None:
    try:
        purged = embedder.purge_other_models()
        if purged:
            log.info("%d vecteur(s) d'un ancien encodeur supprimé(s)", purged)
        embedder.embed_pending(limit=50_000)  # rattrapage initial (30 derniers jours)
        with db.conn() as c:
            has_model = c.execute("SELECT 1 FROM reco_modeles LIMIT 1").fetchone()
        if not has_model:
            ranker.train()
    except Exception:  # noqa: BLE001 — le service doit démarrer même si une tâche échoue
        log.exception("Tâches de démarrage en échec")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not config.DATABASE_URL:
        raise RuntimeError("DATABASE_URL manquant")
    if not config.RECO_TOKEN:
        log.warning("RECO_TOKEN vide : le service accepte les appels sans jeton (à éviter en production)")
    db.ensure_schema()
    embedder.get_embedder()  # charge le modèle une fois au démarrage
    if config.SCHEDULER_ENABLED:
        scheduler.add_job(embedder.embed_pending, "interval", seconds=config.EMBED_EVERY_SECONDS, max_instances=1, coalesce=True)
        scheduler.add_job(
            ranker.train,
            CronTrigger(hour=config.TRAIN_HOUR, minute=config.TRAIN_MINUTE, timezone=config.TIMEZONE),
            max_instances=1,
            coalesce=True,
        )
        scheduler.start()
        threading.Thread(target=_startup_jobs, daemon=True).start()
    yield
    if scheduler.running:
        scheduler.shutdown(wait=False)
    db.close()


app = FastAPI(title="Sentinelle237 Reco", version="1.0.0", lifespan=lifespan, docs_url=None, redoc_url=None)


def require_token(x_reco_token: str = Header(default="")) -> None:
    if config.RECO_TOKEN and not hmac.compare_digest(x_reco_token, config.RECO_TOKEN):
        raise HTTPException(status_code=401, detail="Jeton invalide")


@app.get("/health")
def health() -> dict:
    with db.conn() as c:
        c.execute("SELECT 1")
    return {"ok": True, "encodeur": embedder.get_embedder().name, "modele": ranker.active_model().version}


@app.get("/recommend", dependencies=[Depends(require_token)])
def recommend(
    user_id: str = Query(min_length=1, max_length=64),
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
) -> dict:
    return recommender.recommend(user_id, offset, limit)


@app.post("/users/{user_id}/reset", dependencies=[Depends(require_token)])
def reset(user_id: str) -> dict:
    recommender.reset_user(user_id)
    return {"ok": True}


@app.post("/train", dependencies=[Depends(require_token)])
def train() -> dict:
    return ranker.train()


@app.post("/embed", dependencies=[Depends(require_token)])
def embed(limit: int = Query(512, ge=1, le=5000)) -> dict:
    return {"encodes": embedder.embed_pending(limit)}


@app.get("/stats", dependencies=[Depends(require_token)])
def get_stats(jours: int = Query(14, ge=1, le=90)) -> dict:
    return stats.collect(jours)
