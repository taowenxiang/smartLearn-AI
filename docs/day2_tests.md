# Day 2 Local Test Evidence

Date: 2026-08-02

## Environment

- Backend: `http://127.0.0.1:8000`
- Frontend: `http://127.0.0.1:5173`
- Chat ID: `day2-demo`
- Test document: repository-provided selectable-text `sample.pdf`

## Backend checks

| Check | Expected | Actual |
| --- | --- | --- |
| `GET /health` | `200 {"ok": true}` | Pass |
| Text PDF | `200` with reasonable metadata | Pass: 11 pages, 32,613 characters |
| Non-PDF | `400` | Pass |
| Empty PDF | `400` | Pass |
| PDF without readable text | `422` with OCR explanation | Pass |
| PDF over 30 pages | `400` | Pass |
| Missing chat ID | `404` with re-upload guidance | Pass |
| Configured CORS origin | Preflight includes matching allow-origin header | Pass |

## Browser journey

| Field | Upload | Ask |
| --- | --- | --- |
| Method | `POST` | `POST` |
| URL | `/upload?chat_id=day2-demo` | `/chat` |
| Body type | Multipart `FormData` | JSON |
| Input fields | `file` | `message`, `chat_id` |
| Status | `200` | `200` |
| Response fields | `status`, `filename`, `pages`, `characters` | `answer`, `citations` |

Observed UI behavior:

- Upload is disabled until a PDF is selected.
- Ask is disabled before upload and for a blank question.
- Busy actions show `Uploading…` or `Asking…` and disable both forms.
- A known optimizer and learning-rate question returned a grounded answer with a visible `Page 7` citation chip.
- The ImageNet question returned an insufficient-information answer with no citation chips.
- Stopping the backend produced a visible, actionable connection error while preserving the question.
- Restarting the backend made the old chat ID return `404`; re-uploading recovered the flow as expected.
- At a 390px viewport, the layout had no horizontal overflow and remained keyboard-oriented with visible labels.

## Build checks

- `npm run build`: pass
- `npm run lint`: pass
- `node_modules/` and `dist/`: ignored
- Frontend secret scan: pass; only the public `VITE_API_URL` variable is present

## Known limitation

Uploaded pages live only in backend process memory. A backend restart clears them, so the PDF must be uploaded again before `/chat` can succeed.

## Public demo extension

The teacher approved replacing Railway with the owner's Linux server. Before public deployment, the merged Day 2 slice was extended without changing its core `/health → upload → chat → citations` contract:

- OpenRouter OAuth PKCE is the primary visitor credential path; temporary manual BYOK is the fallback.
- The owner key is no longer a backend environment variable.
- Credentials remain in browser memory and are sent only as a Bearer header for `/chat`.
- PDFs are capped at 10 MB, 30 pages, and 250,000 extracted characters.
- Temporary sessions expire after 30 minutes and are bounded by count and total characters.
- Upload/chat rate limits, AI concurrency, upstream timeouts, security headers, a non-root container, read-only filesystem, and container resource caps are enabled.
- Deterministic evidence-page selection accepts only query-specific PDF pages, preventing adjacent or printed-page-number citations from being presented as verified evidence.

Public-edition automated evidence:

- Backend: 12 tests pass.
- Frontend: lint and production build pass.
- Desktop and 390 px browser checks: meaningful content, no error overlay, no console error, no horizontal overflow.
- Homework acceptance: page 5, page 7, page 7, then no citation plus an insufficient-evidence response.

## Public deployment acceptance

The self-hosted API is exposed through its own Cloudflare Tunnel at
`https://smartlearn-api.wenxiangtao.com`. The production frontend is built for
`https://demo.wenxiangtao.com/smartlearn/`.

Checks completed against the public hostname on 2026-08-02:

| Check | Result |
| --- | --- |
| `GET /health` | `200`, service `smartlearn-api`, version `1.1.0` |
| Anonymous `POST /chat` | `401` before any upstream AI request |
| Production-origin CORS preflight | `200` for `https://demo.wenxiangtao.com` |
| Upload repository `sample.pdf` | `200`, 11 pages, 32,613 characters |
| Ask about optimizer and learning rate | Grounded answer with citation `[Page 7]` and `citations: [7]` |
| Ask for unmentioned ImageNet accuracy | Insufficient-information answer and `citations: []` |

The acceptance request used a visitor-supplied OpenRouter credential. The key
was sent only in the request authorization header and was not configured on or
persisted by the SmartLearn server.
