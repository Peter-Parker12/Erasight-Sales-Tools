import Link from "next/link";

export type OpenDocument = {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  extractedText: string;
};

// Opens a document beside the product record. PDFs and text files render in the
// frame. Other types (DOCX, PPTX) can't be shown by the browser, so their extracted text is shown.
export function DocumentPane({ doc, closeHref }: { doc: OpenDocument; closeHref: string }) {
  const canRenderInline = doc.mimeType === "application/pdf" || doc.mimeType.startsWith("text/");

  return (
    <>
      <div className="phead">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>{doc.title}</h2>
          <div className="muted">{doc.fileName}</div>
        </div>
        <Link className="btn ghost" href={closeHref}>Close</Link>
      </div>

      {canRenderInline ? (
        <iframe className="doc-frame" src={`/documents/${doc.id}`} title={doc.title} />
      ) : (
        <div className="body">
          {doc.extractedText ? (
            <pre className="doc-text">{doc.extractedText}</pre>
          ) : (
            <div className="muted">This file has no extracted text, so it can’t be previewed here.</div>
          )}
        </div>
      )}
    </>
  );
}
