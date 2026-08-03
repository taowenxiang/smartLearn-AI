import { useEffect, useState } from "react"

import { askQuestion, uploadPDF } from "./api.js"
import {
  consumeOpenRouterCallback,
  startOpenRouterOAuth,
} from "./openrouter.js"

const MAX_FILE_BYTES = 10 * 1024 * 1024

function readableError(requestError, fallback) {
  if (requestError instanceof TypeError) {
    return "Cannot reach the backend. Make sure it is running, then try again."
  }
  return requestError.message || fallback
}

export default function App() {
  const [chatId] = useState(() => crypto.randomUUID())
  const [apiKey, setApiKey] = useState("")
  const [credentialMode, setCredentialMode] = useState("oauth")
  const [connectionStatus, setConnectionStatus] = useState("idle")
  const [file, setFile] = useState(null)
  const [upload, setUpload] = useState(null)
  const [message, setMessage] = useState("")
  const [answer, setAnswer] = useState(null)
  const [status, setStatus] = useState("idle")
  const [error, setError] = useState("")

  const isBusy = status !== "idle" || connectionStatus === "connecting"
  const isConnected = apiKey.length >= 20

  useEffect(() => {
    let active = true

    async function finishOpenRouterSignIn() {
      try {
        setConnectionStatus("connecting")
        const key = await consumeOpenRouterCallback()
        if (!active) return
        if (key) {
          setApiKey(key)
          setCredentialMode("oauth")
        }
        setConnectionStatus("idle")
      } catch (requestError) {
        if (!active) return
        setConnectionStatus("idle")
        setError(readableError(requestError, "OpenRouter sign-in failed."))
      }
    }

    finishOpenRouterSignIn()
    return () => {
      active = false
    }
  }, [])

  function handleFileChange(event) {
    const nextFile = event.target.files?.[0] ?? null
    if (nextFile && nextFile.size > MAX_FILE_BYTES) {
      event.target.value = ""
      setFile(null)
      setError("Choose a PDF smaller than 10 MB.")
      return
    }
    setFile(nextFile)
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
    if (!isConnected) {
      setError("Connect OpenRouter before uploading a document.")
      return
    }

    try {
      setStatus("uploading")
      setError("")
      setAnswer(null)
      setUpload(await uploadPDF(file, chatId))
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
      setAnswer(await askQuestion(trimmedMessage, chatId, apiKey))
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

  function disconnectOpenRouter() {
    setApiKey("")
    setFile(null)
    setUpload(null)
    setAnswer(null)
    setMessage("")
    setError("")
  }

  return (
    <main className="app-shell">
      <div className="page-rule" aria-hidden="true" />

      <nav className="archive-nav" aria-label="Portfolio navigation">
        <a href="https://demo.wenxiangtao.com/">
          <span aria-hidden="true">←</span>
          Back to project directory
        </a>
        <span>React · FastAPI · OpenRouter</span>
      </nav>

      <header className="hero">
        <div className="brand-mark" aria-hidden="true">
          SL
        </div>
        <div className="hero-copy">
          <h1>SmartLearn Lite</h1>
          <p>
            Ask grounded questions about one PDF, using your own OpenRouter
            account.
          </p>
          <ul className="hero-meta" aria-label="Demo characteristics">
            <li>Page-aware answers</li>
            <li>Temporary session</li>
            <li>Bring your own key</li>
          </ul>
        </div>
      </header>

      <section className="workspace" aria-label="PDF question workspace">
        <div className="step">
          <div className="step-heading">
            <span className="step-number" aria-hidden="true">
              1
            </span>
            <div>
              <h2>Connect your model access</h2>
              <p>Your key stays in this browser tab and is never stored.</p>
            </div>
          </div>

          <div className="step-body">
            {isConnected ? (
              <div className="connection-summary" role="status">
                <div>
                  <strong>OpenRouter connected</strong>
                  <span>
                    {credentialMode === "oauth"
                      ? "Authorized with PKCE"
                      : "Using a temporary API key"}
                  </span>
                </div>
                <button
                  className="button-secondary"
                  type="button"
                  onClick={disconnectOpenRouter}
                  disabled={isBusy}
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="credential-panel">
                <button
                  type="button"
                  onClick={startOpenRouterOAuth}
                  disabled={isBusy}
                >
                  {connectionStatus === "connecting"
                    ? "Connecting…"
                    : "Connect OpenRouter"}
                </button>
                <button
                  className="text-button"
                  type="button"
                  onClick={() => setCredentialMode("manual")}
                  disabled={isBusy}
                >
                  Use an API key instead
                </button>
                {credentialMode === "manual" && (
                  <div className="manual-key">
                    <label htmlFor="openrouter-key">OpenRouter API key</label>
                    <input
                      id="openrouter-key"
                      type="password"
                      value={apiKey}
                      onChange={(event) => setApiKey(event.target.value.trim())}
                      placeholder="sk-or-v1-…"
                      autoComplete="off"
                      spellCheck="false"
                    />
                    <p>
                      The value is kept only in React memory and disappears
                      when this tab reloads. Use a limited key from your
                      OpenRouter account.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="step">
          <div className="step-heading">
            <span className="step-number" aria-hidden="true">
              2
            </span>
            <div>
              <h2>Choose a document</h2>
              <p>Selectable-text PDF, up to 30 pages and 10 MB.</p>
            </div>
          </div>

          <div className="step-body">
            <form onSubmit={handleUpload} className="form-stack">
              <label htmlFor="pdf-file">PDF file</label>
              <input
                id="pdf-file"
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                disabled={isBusy || !isConnected}
              />
              <button
                type="submit"
                disabled={!file || isBusy || !isConnected}
              >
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
        </div>

        <div className="step">
          <div className="step-heading">
            <span className="step-number" aria-hidden="true">
              3
            </span>
            <div>
              <h2>Ask from the PDF</h2>
              <p>Answers should cite the pages that support them.</p>
            </div>
          </div>

          <div className="step-body">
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
            <div>
              <span className="answer-label">Grounded response</span>
              <h2 id="answer-heading">Answer</h2>
            </div>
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

      <footer className="privacy-note">
        <strong>Privacy boundary</strong>
        <span>
          Keys are never persisted by this site. Extracted PDF text is held in
          server memory for up to 30 minutes and is cleared on restart.
        </span>
      </footer>
    </main>
  )
}
