import { useEffect, useRef, useState } from "react"

import { askQuestion } from "./api.js"

function readableError(requestError) {
  if (requestError instanceof TypeError) {
    return "Cannot reach the backend. Check your connection and try again."
  }
  return requestError.message || "The question could not be answered. Try again."
}

function CitationButtons({ citations, onCitation }) {
  if (!citations?.length) return null
  return (
    <ul className="citation-actions" aria-label="Cited PDF pages">
      {citations.map((page) => (
        <li key={page}>
          <button type="button" onClick={() => onCitation(page)}>
            Page {page}
          </button>
        </li>
      ))}
    </ul>
  )
}

export default function ChatPanel({ chatId, apiKey, onCitation }) {
  const [question, setQuestion] = useState("")
  const [turns, setTurns] = useState([])
  const [isAsking, setIsAsking] = useState(false)
  const [error, setError] = useState("")
  const transcriptRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    const transcript = transcriptRef.current
    if (transcript) transcript.scrollTop = transcript.scrollHeight
  }, [turns, isAsking, error])

  async function handleSubmit(event) {
    event.preventDefault()
    const message = question.trim()
    if (!message || isAsking) return

    setQuestion("")
    setError("")
    setIsAsking(true)
    try {
      const response = await askQuestion(message, chatId, apiKey)
      setTurns((current) => [...current, { question: message, response }])
    } catch (requestError) {
      setQuestion(message)
      setError(readableError(requestError))
    } finally {
      setIsAsking(false)
      window.requestAnimationFrame(() => inputRef.current?.focus())
    }
  }

  return (
    <section className="reader-pane chat-pane" aria-labelledby="chat-heading">
      <header className="pane-heading">
        <div>
          <span className="pane-kicker">Grounded conversation</span>
          <h2 id="chat-heading">Ask this PDF</h2>
        </div>
        <span className="retrieval-status">RAG ready</span>
      </header>

      <div className="chat-transcript" ref={transcriptRef} aria-live="polite">
        {turns.length === 0 && !isAsking && (
          <div className="chat-empty">
            <span aria-hidden="true">⌁</span>
            <strong>Start with a focused question</strong>
            <p>
              SmartLearn retrieves the most relevant passages before answering.
              Every usable citation opens the supporting PDF page.
            </p>
          </div>
        )}

        {turns.map((turn, index) => (
          <article className="chat-turn" key={`${turn.question}-${index}`}>
            <div className="user-message">
              <span>You</span>
              <p>{turn.question}</p>
            </div>
            <div className="assistant-message">
              <span>SmartLearn</span>
              <p>{turn.response.answer}</p>
              <CitationButtons
                citations={turn.response.citations}
                onCitation={onCitation}
              />
              {turn.response.sources?.length > 0 && (
                <details className="source-details">
                  <summary>{turn.response.sources.length} retrieved sources</summary>
                  <ol>
                    {turn.response.sources.map((source) => (
                      <li key={`${source.chunk_id}-${source.page}`}>
                        <button type="button" onClick={() => onCitation(source.page)}>
                          <strong>Page {source.page}</strong>
                          <span>{source.preview}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          </article>
        ))}

        {isAsking && (
          <div className="thinking-message" role="status">
            <span className="thinking-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            Retrieving evidence and drafting an answer…
          </div>
        )}
        {error && (
          <p className="chat-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <form className="chat-composer" onSubmit={handleSubmit}>
        <label htmlFor="chat-question">Question about this document</label>
        <div className="composer-row">
          <textarea
            ref={inputRef}
            id="chat-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
            placeholder="What is the document's main conclusion?"
            rows="2"
            maxLength="2000"
            disabled={isAsking}
          />
          <button type="submit" disabled={!question.trim() || isAsking}>
            {isAsking ? "Asking…" : "Ask"}
          </button>
        </div>
        <p>Enter to send · Shift + Enter for a new line</p>
      </form>
    </section>
  )
}
