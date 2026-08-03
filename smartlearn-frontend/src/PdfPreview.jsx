import { useState } from "react"

import { getDocumentFileURL } from "./api.js"

export default function PdfPreview({ chatId, filename, page, pageCount }) {
  const [loadedSource, setLoadedSource] = useState("")
  const source = getDocumentFileURL(chatId, page)
  const isLoading = loadedSource !== source

  return (
    <section className="reader-pane pdf-pane" aria-labelledby="pdf-heading">
      <header className="pane-heading">
        <div>
          <span className="pane-kicker">Source document</span>
          <h2 id="pdf-heading">{filename}</h2>
        </div>
        <span className="page-indicator" aria-live="polite">
          Page {page} of {pageCount}
        </span>
      </header>

      <div className="pdf-frame-wrap">
        {isLoading && (
          <div className="pdf-loading" role="status">
            Loading page {page}…
          </div>
        )}
        <iframe
          key={source}
          className="pdf-frame"
          src={source}
          title={`${filename}, page ${page}`}
          onLoad={() => setLoadedSource(source)}
        />
      </div>

      <a className="document-link" href={source} target="_blank" rel="noreferrer">
        Open PDF in a new tab
        <span aria-hidden="true">↗</span>
      </a>
    </section>
  )
}
