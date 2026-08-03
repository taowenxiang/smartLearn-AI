# SmartLearn Lite

SmartLearn Lite is a temporary, citation-aware PDF question-answering demo built during the AI workshop labs. Day 3 adds a local retrieval pipeline and side-by-side PDF reader while preserving the visitor-funded OpenRouter boundary: every visitor connects their own account or supplies a temporary API key.

## Architecture

```text
React/Vite frontend
  -> FastAPI /upload (temporary PDF + FAISS index)
  -> sentence-transformers retrieval (local CPU)
  -> FastAPI /chat (retrieved chunks + visitor Bearer key)
  -> OpenRouter grounded answer
  -> clickable citations in the PDF reader
```

The frontend never persists a key. The backend never stores or logs one and has no owner OpenRouter credential. The uploaded PDF, extracted text, FAISS artifacts, and short chat history expire after 30 minutes and are removed on eviction or restart, so the Lab C re-upload behavior remains explicit.

## Local development

Backend:

```bash
cd smartlearn-backend
python -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn main:app --reload --port 8000
```

Frontend:

```bash
cd smartlearn-frontend
npm install
npm run dev
```

Copy the repository `.env.example` and frontend `.env.example` only when you need to override defaults. Do not add an owner `OPENROUTER_API_KEY` to the server.

## Verification

```bash
cd smartlearn-backend && .venv/bin/pytest -q
cd smartlearn-frontend && npm run lint && npm run build
```

Local workshop evidence is recorded in `docs/day2_tests.md`. Self-hosting and rollback instructions are in `docs/self_hosting.md`.

## Public safety boundaries

- PDF: selectable text only, at most 30 pages, 10 MB, and 250,000 extracted characters.
- Temporary state: 30-minute TTL with bounded sessions, text, and uploaded bytes.
- Traffic: per-IP upload/chat limits, bounded indexing/AI concurrency, and explicit timeouts.
- Container: non-root user, read-only filesystem, dropped capabilities, resource and process limits.
- CORS: exact frontend origins; wildcard origins are not used.
