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
