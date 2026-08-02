# SmartLearn Lite

SmartLearn Lite is a temporary, citation-aware PDF question-answering demo built during the Day 2 AI workshop lab. The public edition keeps the classroom request contract while making owner-funded model abuse impossible: every visitor connects their own OpenRouter account or supplies a temporary API key.

## Architecture

```text
React/Vite frontend
  -> FastAPI /upload (temporary PDF text)
  -> FastAPI /chat (visitor Bearer key)
  -> OpenRouter
```

The frontend never persists a key. The backend never stores or logs one and has no owner OpenRouter credential. Extracted text lives in a bounded in-memory store for up to 30 minutes, so restart and re-upload behavior remains visible as required by Lab C.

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
- Temporary state: 30-minute TTL, bounded sessions and total characters.
- Traffic: per-IP upload/chat limits, four concurrent AI calls, and explicit timeouts.
- Container: non-root user, read-only filesystem, dropped capabilities, resource and process limits.
- CORS: exact frontend origins; wildcard origins are not used.
