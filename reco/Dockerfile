# Contexte de construction : la RACINE du dépôt (Coolify : Base directory « / »,
# Dockerfile location « /reco/Dockerfile »). Les chemins COPY partent donc de la racine.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    RECO_MODEL_CACHE=/models \
    PORT=8000

WORKDIR /srv

COPY reco/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Le modèle d'embeddings est téléchargé une fois, pendant la construction de l'image :
# en production, le service n'a besoin d'aucun accès Internet.
ARG RECO_EMBED_MODEL=sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2
ENV RECO_EMBED_MODEL=${RECO_EMBED_MODEL}
RUN python -c "import os; from fastembed import TextEmbedding; TextEmbedding(model_name=os.environ['RECO_EMBED_MODEL'], cache_dir='/models')"

# Au démarrage, aucun appel réseau vers Hugging Face : le modèle est déjà dans l'image
ENV HF_HUB_OFFLINE=1

COPY reco/app ./app

RUN useradd --create-home --uid 10001 reco && chown -R reco /models
USER reco

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8000\")}/health', timeout=4)"

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --workers 1"]
