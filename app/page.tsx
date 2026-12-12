import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { withParams } from "@/lib/format";
import { loadDocument, loadProduct } from "@/lib/views";
import { TopBar } from "@/components/top-bar";
import { ProductPane } from "@/components/product-pane";
import { DocumentPane } from "@/components/document-pane";

type SearchParams = { q?: string; course?: string; productError?: string; error?: string; sq?: string; doc?: string };

type Row = {
  key: string;
  kind: string;
  title: string;
  meta: string;
  body?: string;
  courseId: string;
  anchor?: string;
};

function snippet(text: string, term: string) {
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx < 0) return text.slice(0, 160);
  const start = Math.max(0, idx - 80);
  const end = Math.min(text.length, idx + term.length + 120);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

// Results on the left, product record on the right. Without a search term, lists all products.
export default async function SearchPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const term = (sp.q ?? "").trim();
  const isAdmin = user.role === "ADMIN";

  let rows: Row[];
  if (term) {
    const [courses, documents, scenarios] = await Promise.all([
      db.course.findMany({
        where: { OR: [{ name: { contains: term } }, { description: { contains: term } }] },
        orderBy: { name: "asc" },
        take: 20,
      }),
      db.document.findMany({
        where: { OR: [{ title: { contains: term } }, { extractedText: { contains: term } }] },
        include: { course: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      db.scenario.findMany({
        where: { OR: [{ title: { contains: term } }, { body: { contains: term } }] },
        include: { course: { select: { name: true } } },
        orderBy: { updatedAt: "desc" },
        take: 30,
      }),
    ]);
    rows = [
      ...courses.map((c) => ({
        key: `course-${c.id}`,
        kind: "Product",
        title: c.name,
        meta: "Product",
        body: c.description || undefined,
        courseId: c.id,
      })),
      ...scenarios.map((s) => ({
        key: `scenario-${s.id}`,
        kind: "Scenario",
        title: s.title,
        meta: s.course.name,
        body: snippet(s.body, term),
        courseId: s.courseId,
        anchor: `scenario-${s.id}`,
      })),
      ...documents.map((d) => ({
        key: `doc-${d.id}`,
        kind: "Document",
        title: d.title,
        meta: `${d.course.name} · ${d.fileName}`,
        body: d.extractedText ? snippet(d.extractedText, term) : undefined,
        courseId: d.courseId,
        anchor: `doc-${d.id}`,
      })),
    ];
  } else {
    const courses = await db.course.findMany({ orderBy: { name: "asc" } });
    rows = courses.map((c) => ({
      key: `course-${c.id}`,
      kind: "Product",
      title: c.name,
      meta: c.startDate ? `Starts ${c.startDate}` : "Product",
      body: c.description || undefined,
      courseId: c.id,
    }));
  }

  const selected = sp.course === "none" ? null : (sp.course ?? rows[0]?.courseId ?? null);
  const hrefFor = (courseId: string, anchor?: string) =>
    withParams("/", { q: term, course: courseId }) + (anchor ? `#${anchor}` : "");

  const openDoc = sp.doc ? await loadDocument(sp.doc) : null;
  const [product, courses] = await Promise.all([
    selected ? loadProduct(selected, user) : null,
    db.course.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <>
      <TopBar title="Search" search={{ action: "/", q: term, placeholder: "Search products, scenarios and documents…" }} />

      {sp.error === "forbidden" && (
        <div className="banners">
          <div className="err">That page is for admins.</div>
        </div>
      )}

      <div className="panes">
        <section className="pane list">
          <div className="phead">
            <h2>{term ? `${rows.length} result${rows.length === 1 ? "" : "s"}` : "Products"}</h2>
            <span className="muted">
              {term ? `for “${term}”` : "Type in the search bar to search products, scenarios and documents"}
            </span>
          </div>
          <div className="scroll list-items">
            {rows.length === 0 ? (
              <div className="empty">
                {term ? "Nothing matches." : "No products yet. An admin needs to sync them from Twenty."}
              </div>
            ) : (
              rows.map((r) => (
                <Link key={r.key} href={hrefFor(r.courseId, r.anchor)} className="card">
                  <span className="chip">{r.kind}</span> <b>{r.title}</b>
                  {r.body && <div className="result-body">{r.body}</div>}
                  <div className="muted">{r.meta}</div>
                </Link>
              ))
            )}
          </div>
        </section>

        {selected && (
          <section className="pane prod">
            <ProductPane
              product={product}
              courses={courses}
              isAdmin={isAdmin}
              hrefFor={(id) => hrefFor(id)}
              closeHref={withParams("/", { q: term, course: "none" })}
              productError={sp.productError}
              scenarioQuery={sp.sq}
              openHref={(docId) => withParams("/", { q: term, course: selected ?? undefined, doc: docId })}
              keep={{ q: term, course: selected ?? undefined }}
            />
          </section>
        )}

        {openDoc && (
          <section className="pane doc">
            <DocumentPane doc={openDoc} closeHref={withParams("/", { q: term, course: selected ?? undefined })} />
          </section>
        )}
      </div>
    </>
  );
}
