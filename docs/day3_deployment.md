# Day 3 RAG Deployment

Deployment date: 2026-08-03

## Release

- Frontend: `https://demo.wenxiangtao.com/smartlearn/`
- Backend: `https://smartlearn-api.wenxiangtao.com`
- SmartLearn release commit: `f28d6e8`
- Demo router release commit: `fbb2597`
- Vercel deployment: `dpl_5MMtsQNEGrXNyeaqmGDTeNG2u5VU` (`READY`, production)

Day 3 replaces page-level lexical selection with local MiniLM embeddings, a
FAISS inner-product index, fresh retrieval for every turn, a bounded temporary
conversation history, and an OpenRouter answer composed only from retrieved
chunks. The visitor still supplies the OpenRouter credential; no owner key is
configured on the server.

The uploaded PDF and index are held under the container's 128 MB temporary
filesystem. Their lifetime follows the existing 30-minute document session and
they are removed on expiry, eviction, replacement, or restart. The container
remains non-root, read-only, capability-free, and limited to 1 GiB RAM.

## Acceptance

| Check | Result |
| --- | --- |
| Backend health | `200`, API version `1.2.0` |
| Public OpenAPI | Includes upload, chat, health, and temporary PDF file route |
| Production upload | `pdf1.pdf`: 28 pages, 108,972 characters, 26.57 seconds on cold model load |
| Local semantic retrieval in production container | ROUGE-L answer retrieved from Page 6 |
| PDF preview response | Inline `application/pdf`, byte ranges enabled, `Cache-Control: no-store` |
| Anonymous chat | `401`; visitor OpenRouter credential remains mandatory |
| Production CORS | Exact `https://demo.wenxiangtao.com` origin accepted |
| Automated backend tests | 28 passed |
| Frontend checks | ESLint and Vite production build passed |
| Vercel build | Production deployment `READY` for demo-router commit `fbb2597` |
| Browser acceptance | Desktop panes equal height; citation changes PDF page; 390 px stacks with no horizontal overflow; no console errors |

The production browser citation test used a mocked chat response because the
server intentionally has no owner OpenRouter key. The retrieval result itself
was separately exercised inside the production API container against the real
uploaded index. A complete generative answer requires a visitor-supplied key.

## Rollback

The previous backend image remains available in Docker's local image cache and
the preceding Vercel production deployment is a rollback candidate. Backend
rollback does not require data migration because all SmartLearn document and
conversation state is temporary.
