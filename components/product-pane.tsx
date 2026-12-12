import Link from "next/link";
import { createScenario, deleteDocument, deleteScenario, updateScenario, uploadDocument } from "@/app/courses/actions";
import { LEAD_TYPE_LABELS, labelOf } from "@/lib/crm-labels";
import { formatPhone } from "@/lib/format";

export type ProductData = {
  id: string;
  name: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  documents: { id: string; title: string; fileName: string; extractedText: string }[];
  scenarios: { id: string; title: string; body: string }[];
  leads: { id: string; name: string; phone: string; leadType: string | null }[];
};

type Props = {
  product: ProductData | null;
  courses: { id: string; name: string }[];
  isAdmin: boolean;
  hrefFor: (courseId: string) => string;
  closeHref: string;
  productError?: string;
  // Link that opens a document in the viewer pane.
  openHref: (documentId: string) => string;
  // Keyword typed in the scenario search box (URL param "sq").
  scenarioQuery?: string;
  // Other URL params to keep when the scenario search form is submitted.
  keep?: Record<string, string | undefined>;
};

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Shows text with every occurrence of the search term highlighted.
function Highlight({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const lower = term.toLowerCase();
  const parts = text.split(new RegExp(`(${escapeRegExp(term)})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === lower ? <mark key={i} className="hit">{part}</mark> : <span key={i}>{part}</span>,
      )}
    </>
  );
}

// The product record shown beside the customer (or on its own, for products).
export function ProductPane({
  product,
  courses,
  isAdmin,
  hrefFor,
  closeHref,
  productError,
  openHref,
  scenarioQuery,
  keep = {},
}: Props) {
  if (!product) return <div className="empty">Select a product.</div>;

  const term = (scenarioQuery ?? "").trim();
  const lower = term.toLowerCase();
  const scenarios = term
    ? product.scenarios.filter((s) => (s.title + " " + s.body).toLowerCase().includes(lower))
    : product.scenarios;

  const facts = [
    product.startDate && `Starts ${product.startDate}`,
    `${product.documents.length} documents`,
    `${product.scenarios.length} scenarios`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div className="phead">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>{product.name}</h2>
          <div className="muted">{facts}</div>
        </div>
        <Link className="btn ghost" href={closeHref}>Close</Link>
      </div>

      <div className="tabs flush scrollx">
        {courses.map((c) => (
          <Link key={c.id} className={`tab${c.id === product.id ? " on" : ""}`} href={hrefFor(c.id)}>
            {c.name}
          </Link>
        ))}
      </div>

      <div className="body">
        {productError && <div className="err">{productError}</div>}
        {product.description && <p className="desc">{product.description}</p>}

        <div className="section-h">Documents ({product.documents.length})</div>
        {product.documents.length === 0 && <div className="muted">No documents yet.</div>}
        {product.documents.map((d) => (
          <div key={d.id} id={`doc-${d.id}`} className="card">
            <div className="row-flex">
              <h3>{d.title}</h3>
              <Link className="btn" href={openHref(d.id)}>Open</Link>
              {isAdmin && (
                <form action={deleteDocument.bind(null, product.id, d.id)}>
                  <button className="btn danger">Delete</button>
                </form>
              )}
            </div>
            <div className="muted">
              {d.fileName} · {d.extractedText ? "searchable" : "not searchable (no text extracted)"}
            </div>
          </div>
        ))}
        {isAdmin && (
          <form action={uploadDocument.bind(null, product.id)} className="card form">
            <div className="form-title">
              Upload document <span className="muted">(admin)</span>
            </div>
            <input className="input" name="title" placeholder="Title (optional)" />
            <input name="file" type="file" required accept=".pdf,.docx,.txt,.md,.pptx" />
            <div>
              <button className="btn primary">Upload</button>
            </div>
          </form>
        )}

        <div className="section-h">
          Scenarios ({scenarios.length}
          {term ? ` of ${product.scenarios.length}` : ""})
        </div>
        <form method="GET" className="row-flex">
          {Object.entries(keep).map(([name, value]) =>
            value ? <input key={name} type="hidden" name={name} value={value} /> : null,
          )}
          <input className="input" name="sq" defaultValue={term} placeholder="Search scenarios by keyword…" />
          <button className="btn">Search</button>
        </form>
        {term && scenarios.length === 0 && <div className="muted">No scenarios match “{term}”.</div>}
        {scenarios.map((s) => (
          <div key={s.id} id={`scenario-${s.id}`} className="card">
            {isAdmin ? (
              <form action={updateScenario.bind(null, product.id, s.id)} className="form">
                <input className="input" name="title" defaultValue={s.title} required />
                <textarea className="input" name="body" defaultValue={s.body} rows={6} />
                <div className="row-flex">
                  <button className="btn primary">Save</button>
                  <button
                    formAction={deleteScenario.bind(null, product.id, s.id)}
                    formNoValidate
                    className="btn danger"
                  >
                    Delete
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h3>
                  <Highlight text={s.title} term={term} />
                </h3>
                <p className="scenario-body">
                  <Highlight text={s.body} term={term} />
                </p>
              </>
            )}
          </div>
        ))}
        {isAdmin && (
          <form action={createScenario.bind(null, product.id)} className="card form">
            <div className="form-title">New scenario</div>
            <input className="input" name="title" required placeholder="Scenario title, e.g. Price objection" />
            <textarea className="input" name="body" rows={5} placeholder="Steps, talk track, key points…" />
            <div>
              <button className="btn primary">Add scenario</button>
            </div>
          </form>
        )}

        <div className="section-h">Leads in this product ({product.leads.length})</div>
        {product.leads.length === 0 && <div className="muted">No visible leads in this product.</div>}
        {product.leads.map((l) => (
          <Link key={l.id} href={`/leads?lead=${l.id}`} className="card">
            <b>{l.name}</b>{" "}
            <span className="muted">
              {formatPhone(l.phone)} · {labelOf(LEAD_TYPE_LABELS, l.leadType)}
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
