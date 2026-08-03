FROM python:3.11-slim

ARG RAG_MODEL_NAME=sentence-transformers/all-MiniLM-L6-v2
ARG TORCH_VERSION=2.8.0

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TOKENIZERS_PARALLELISM=false \
    OMP_NUM_THREADS=2 \
    RAG_MODEL_PATH=/opt/models/all-MiniLM-L6-v2

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir \
      --index-url https://download.pytorch.org/whl/cpu \
      "torch==${TORCH_VERSION}" && \
    pip install --no-cache-dir -r requirements.txt

# The runtime filesystem is read-only. Bake the small embedding model into the
# image so the first public upload never needs network access or a writable home.
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('${RAG_MODEL_NAME}').save('${RAG_MODEL_PATH}')"
RUN chmod -R a+rX "${RAG_MODEL_PATH}"

RUN addgroup --system app && adduser --system --ingroup app app

COPY --chown=app:app . .

USER app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.getenv('PORT', '8000') + '/health', timeout=3)"

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
