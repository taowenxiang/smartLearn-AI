# Day 2 Deployment

Deployment date: 2026-08-02

The instructor approved replacing Railway with the repository owner's Linux
server. The observable Day 2 contract remains the same: a public frontend calls
a separately deployed public FastAPI backend, and the backend calls OpenRouter
with visitor-provided access.

## URLs

- Portfolio entry: `https://www.wenxiangtao.com`
- Frontend: `https://demo.wenxiangtao.com/smartlearn/`
- Backend health: `https://smartlearn-api.wenxiangtao.com/health`
- Backend docs: `https://smartlearn-api.wenxiangtao.com/docs`

## Source

- Repository: `https://github.com/taowenxiang/smartLearn-AI`
- Production branch / merge target: `main`
- Public-demo merge commit: `04faa64d8462ba4b9cd6a22703ca06a01dd09c58`
- Current SmartLearn release commit: `b298f6b6c2b88c78381b165385a73ea10468d89a`
- Public-demo pull request: `https://github.com/taowenxiang/smartLearn-AI/pull/2`
- Browser-icon follow-up: `https://github.com/taowenxiang/smartLearn-AI/pull/3`
- Demo router merge: `https://github.com/taowenxiang/demo-router/pull/1`
- Portfolio merge: `https://github.com/taowenxiang/taowenxiang.github.io/pull/2`

## Deployment boundaries

- Backend source: `smartlearn-backend`
- Backend runtime: Docker Compose on `/home/mount/services/smartlearn`
- Public backend connector: dedicated Cloudflare Tunnel `smartlearn-api`
- Frontend source: `smartlearn-frontend`
- Frontend runtime: built into the `demo-router` Vercel project at `/smartlearn/`

The Cloudflare credential is scoped to this one Tunnel. It is stored only on
the server as a mode-0600 Docker secret; the account-wide Cloudflare certificate
was never copied to the server.

## Environment variable names

- Backend: `ALLOWED_ORIGINS`, document/resource limits, and OpenRouter timeout/model configuration
- Frontend build: `VITE_API_URL`, `VITE_APP_BASE_PATH`
- Visitor credential: OpenRouter OAuth PKCE or temporary manual BYOK

The public edition intentionally does not configure an owner
`OPENROUTER_API_KEY` on the server. A visitor credential is sent as a Bearer
header for `/chat`, remains in the browser tab, and is not persisted by the
site. This prevents public visitors from consuming the owner's OpenRouter
balance.

## Acceptance results

| Check | Result |
| --- | --- |
| Public `/health` | Pass: HTTP 200, service `smartlearn-api`, version `1.1.0` |
| Public `/docs` | Pass: HTTP 200 Swagger UI |
| Anonymous `/chat` | Pass: HTTP 401 before any upstream request |
| Production-origin CORS | Pass for `https://demo.wenxiangtao.com` |
| PDF upload | Pass: 11 pages, 32,613 characters |
| Known `/chat` question | Pass: optimizer and learning-rate answer cites Page 7 |
| Unknown ImageNet question | Pass: insufficient-information answer, no citations |
| Production UI | Pass: correct API hostname, no console errors |
| Mobile UI | Pass at 390 px with no horizontal overflow |
| Automated backend tests | Pass: 12 |
| Frontend lint and build | Pass |

The public acceptance request used a visitor-supplied OpenRouter credential.
No secret value or private PDF text is present in this record.

## Known limitations

- Extracted PDF pages are held only in bounded server memory for up to 30 minutes.
- A backend restart or expiry clears the temporary document; the user must upload it again.
- Only selectable-text PDFs are supported; scanned documents require OCR, which is outside Day 2.
- The public demo caps files at 10 MB, 30 pages, and 250,000 extracted characters.
- Rate limits, total-memory bounds, AI concurrency limits, and upstream timeouts deliberately constrain the demo.

## Three-minute demo script

1. Open the portfolio and select **SmartLearn Lite**.
2. Show the public `/health` endpoint in another tab.
3. Connect a personal OpenRouter account or use a temporary visitor API key.
4. Upload the repository `sample.pdf`.
5. Ask which optimizer and learning-rate schedule are used; point out the Page 7 citation.
6. Ask for ImageNet accuracy; point out the honest insufficient-evidence response and absence of citations.
7. Explain the path: Vercel frontend → Cloudflare Tunnel → self-hosted FastAPI → visitor-authorized OpenRouter.
8. State that restarts and the 30-minute expiry require re-uploading because Day 2 uses temporary in-memory state.

## Recovery

If the frontend fails, keep the healthy backend running and roll the
`demo-router` Vercel deployment back to its last known-good `main` commit. If
the backend fails, stop the Tunnel connector until the container is healthy,
then verify `/health`, re-upload the PDF, and repeat both known and unknown
questions. Do not weaken CORS or add a server-side owner API key as a shortcut.
