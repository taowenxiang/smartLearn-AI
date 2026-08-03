import { useEffect, useRef, useState } from "react"

import { uploadPDF } from "./api.js"
import ChatPanel from "./ChatPanel.jsx"
import PdfPreview from "./PdfPreview.jsx"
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
  const [documentKey, setDocumentKey] = useState(0)
  const [activePage, setActivePage] = useState(1)
  const [status, setStatus] = useState("idle")
  const [error, setError] = useState("")
  const readerRef = useRef(null)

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
    setActivePage(1)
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
      const result = await uploadPDF(file, chatId)
      setUpload(result)
      setActivePage(1)
      setDocumentKey((current) => current + 1)
      window.requestAnimationFrame(() => {
        readerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      })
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

  function showCitation(page) {
    setActivePage(Math.min(upload?.pages || 1, Math.max(1, Number(page) || 1)))
    if (window.matchMedia("(max-width: 58rem)").matches) {
      window.requestAnimationFrame(() => {
        readerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      })
    }
  }

  function disconnectOpenRouter() {
    setApiKey("")
    setFile(null)
    setUpload(null)
    setActivePage(1)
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
        <span>React · FastAPI · FAISS · OpenRouter</span>
      </nav>

      <header className="hero">
        <div className="brand-mark" aria-hidden="true">
          SL
        </div>
        <div className="hero-copy">
          <h1>SmartLearn Lite</h1>
          <p>
            Read one PDF with retrieval-grounded answers, visible source pages,
            and your own OpenRouter account.
          </p>
          <ul className="hero-meta" aria-label="Demo characteristics">
            <li>Semantic retrieval</li>
            <li>Clickable citations</li>
            <li>Temporary session</li>
            <li>Bring your own key</li>
          </ul>
        </div>
      </header>

      <section className="workspace" aria-label="PDF setup">
        <div className="step">
          <div className="step-heading">
            <span className="step-number" aria-hidden="true">1</span>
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
                  {connectionStatus === "connecting" ? "Connecting…" : "Connect OpenRouter"}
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
                      The value is kept only in React memory and disappears when
                      this tab reloads. Use a limited key from your OpenRouter account.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="step">
          <div className="step-heading">
            <span className="step-number" aria-hidden="true">2</span>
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
              <button type="submit" disabled={!file || isBusy || !isConnected}>
                {status === "uploading" ? "Building index…" : "Upload and index PDF"}
              </button>
            </form>

            {upload && (
              <div className="upload-summary" role="status">
                <div>
                  <strong>{upload.filename}</strong>
                  <span>Indexed and ready for questions</span>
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
      </section>

      {status === "uploading" && (
        <p className="active-status" role="status" aria-live="polite">
          Reading the PDF, creating text chunks, and building its search index…
        </p>
      )}

      {error && <p className="error-message" role="alert">{error}</p>}

      {upload && (
        <section className="reading-room" ref={readerRef} aria-label="PDF reading room">
          <PdfPreview
            chatId={chatId}
            filename={upload.filename}
            page={activePage}
            pageCount={upload.pages}
          />
          <ChatPanel
            key={documentKey}
            chatId={chatId}
            apiKey={apiKey}
            onCitation={showCitation}
          />
        </section>
      )}

      <footer className="privacy-note">
        <strong>Privacy boundary</strong>
        <span>
          Keys are never persisted by this site. The PDF, extracted text, search
          index, and conversation are temporary and expire after 30 minutes or a
          server restart.
        </span>
      </footer>
    </main>
  )
}
