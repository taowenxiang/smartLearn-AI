import { useState } from "react"

import { askQuestion, uploadPDF } from "./api.js"

function readableError(requestError, fallback) {
  if (requestError instanceof TypeError) {
    return "Cannot reach the backend. Make sure it is running, then try again."
  }
  return requestError.message || fallback
}

export default function App() {
  const [file, setFile] = useState(null)
  const [upload, setUpload] = useState(null)
  const [message, setMessage] = useState("")
  const [answer, setAnswer] = useState(null)
  const [status, setStatus] = useState("idle")
  const [error, setError] = useState("")

  const isBusy = status !== "idle"

  function handleFileChange(event) {
    setFile(event.target.files?.[0] ?? null)
    setUpload(null)
    setAnswer(null)
    setError("")
  }

  async function handleUpload(event) {
    event.preventDefault()
    if (!file) {
      setError("Choose a PDF before uploading.")
      return
    }

    try {
      setStatus("uploading")
      setError("")
      setAnswer(null)
      setUpload(await uploadPDF(file))
    } catch (requestError) {
      setUpload(null)
      setError(
        readableError(
          requestError,
          "The PDF could not be uploaded. Check the backend and try again.",
        ),
      )
    } finally {
      setStatus("idle")
    }
  }

  async function handleAsk(event) {
    event.preventDefault()
    const trimmedMessage = message.trim()

    if (!upload) {
      setError("Upload a PDF before asking a question.")
      return
    }
    if (!trimmedMessage) {
      setError("Write a question before asking.")
      return
    }

    try {
      setStatus("asking")
      setError("")
      setAnswer(await askQuestion(trimmedMessage))
    } catch (requestError) {
      setError(
        readableError(
          requestError,
          "The question could not be answered. Check the backend and try again.",
        ),
      )
    } finally {
      setStatus("idle")
    }
  }

  return (
    <main>
      <header className="hero">
        <div className="brand-mark" aria-hidden="true">
          SL
        </div>
        <div>
          <h1>SmartLearn Lite</h1>
          <p>
            Upload one course PDF and ask questions grounded in its pages.
          </p>
        </div>
      </header>

      <section className="workspace" aria-label="PDF question workspace">
        <div className="step">
          <div className="step-heading">
            <span className="step-number" aria-hidden="true">
              1
            </span>
            <div>
              <h2>Choose a document</h2>
              <p>Text-based PDF, up to 30 pages.</p>
            </div>
          </div>

          <form onSubmit={handleUpload} className="form-stack">
            <label htmlFor="pdf-file">PDF file</label>
            <input
              id="pdf-file"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              disabled={isBusy}
            />
            <button type="submit" disabled={!file || isBusy}>
              {status === "uploading" ? "Uploading…" : "Upload PDF"}
            </button>
          </form>

          {upload && (
            <div className="upload-summary" role="status">
              <div>
                <strong>{upload.filename}</strong>
                <span>Ready for questions</span>
              </div>
              <dl>
                <div>
                  <dt>Pages</dt>
                  <dd>{upload.pages}</dd>
                </div>
                <div>
                  <dt>Characters</dt>
                  <dd>{upload.characters.toLocaleString()}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        <div className="step">
          <div className="step-heading">
            <span className="step-number" aria-hidden="true">
              2
            </span>
            <div>
              <h2>Ask from the PDF</h2>
              <p>Answers should cite the pages that support them.</p>
            </div>
          </div>

          <form onSubmit={handleAsk} className="form-stack">
            <label htmlFor="message">Question</label>
            <textarea
              id="message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="What is the main conclusion of the document?"
              rows="4"
              disabled={isBusy}
            />
            <button
              type="submit"
              disabled={!upload || !message.trim() || isBusy}
            >
              {status === "asking" ? "Asking…" : "Ask question"}
            </button>
          </form>

          {!upload && (
            <p className="empty-note">Upload a PDF to unlock questions.</p>
          )}
        </div>
      </section>

      {status !== "idle" && (
        <p className="active-status" role="status" aria-live="polite">
          {status === "uploading"
            ? "Uploading and reading the PDF…"
            : "Finding an answer in the uploaded pages…"}
        </p>
      )}

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {answer && (
        <section className="answer" aria-labelledby="answer-heading">
          <div className="answer-heading">
            <h2 id="answer-heading">Answer</h2>
            {answer.citations.length > 0 && (
              <ul className="citations" aria-label="Cited pages">
                {answer.citations.map((page) => (
                  <li key={page}>Page {page}</li>
                ))}
              </ul>
            )}
          </div>
          <p>{answer.answer}</p>
        </section>
      )}

      <footer>
        Documents stay in temporary memory. Re-upload after the backend
        restarts.
      </footer>
    </main>
  )
}
