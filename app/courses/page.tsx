import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { withParams } from "@/lib/format";
import { leadScope, loadDocument, loadProduct } from "@/lib/views";
import { TopBar } from "@/components/top-bar";
import { ProductPane } from "@/components/product-pane";
import { DocumentPane } from "@/components/document-pane";
import { syncCoursesFromTwenty } from "./actions";

type SearchParams = {
  q?: string;
  course?: string;
  synced?: string;
  error?: string;
  productError?: string;
  sq?: string;
  doc?: string;
};

// Product list on the left, product record on the right.
export default async function CoursesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const term = (sp.q ?? "").trim();
  const isAdmin = user.role === "ADMIN";

  const all = await db.course.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { documents: true, scenarios: true } },
      leads: { where: leadScope(user), select: { id: true } },
    },
  });
  const list = all.filter((c) => !term || c.name.toLowerCase().includes(term.toLowerCase()));
  const selected = sp.course === "none" ? null : (sp.course ?? list[0]?.id ?? null);
  const product = selected ? await loadProduct(selected, user) : null;
  const openDoc = sp.doc ? await loadDocument(sp.doc) : null;

  const hrefFor = (courseId: string) => withParams("/courses", { q: term, course: courseId });
  const lastSynced = all.reduce<Date | null>(
    (latest, c) => (!latest || c.syncedAt > latest ? c.syncedAt : latest),
    null,
  );

  return (
    <>
      <TopBar title="Products" search={{ action: "/courses", q: term, placeholder: "Filter products by name" }}>
        {isAdmin && (
          <form action={syncCoursesFromTwenty}>
            <button className="btn primary">Sync from Twenty</button>
          </form>
        )}
      </TopBar>

      {(sp.synced || sp.error) && (
        <div className="banners">
          {sp.synced && <div className="banner">Synced {sp.synced} course(s) from Twenty.</div>}
          {sp.error && <div className="err">{sp.error}</div>}
        </div>
      )}

      <div className="panes">
        <section className="pane list">
          <div className="phead">
            <h2>Products (courses)</h2>
            <span className="muted">
              Synced from Twenty{lastSynced ? ` · last sync ${lastSynced.toLocaleString("en-GB")}` : ""}
            </span>
          </div>
          <div className="scroll">
            {list.length === 0 ? (
              <div className="empty">
                {all.length === 0
                  ? isAdmin
                    ? "No courses yet. Click “Sync from Twenty” to import them."
                    : "No courses yet. An admin needs to sync them from Twenty."
                  : "No products match."}
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Start</th>
                    <th>Documents</th>
                    <th>Scenarios</th>
                    <th>{isAdmin ? "All leads" : "My leads"}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((c) => (
                    <tr key={c.id} className={`row${selected === c.id ? " sel" : ""}`}>
                      <td>
                        <Link href={hrefFor(c.id)}>{c.name}</Link>
                      </td>
                      <td>{c.startDate ?? "—"}</td>
                      <td>{c._count.documents}</td>
                      <td>{c._count.scenarios}</td>
                      <td>{c.leads.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {selected && (
          <section className="pane prod">
            <ProductPane
              product={product}
              courses={all}
              isAdmin={isAdmin}
              hrefFor={hrefFor}
              closeHref={withParams("/courses", { q: term, course: "none" })}
              productError={sp.productError}
              scenarioQuery={sp.sq}
              openHref={(docId) => withParams("/courses", { q: term, course: selected ?? undefined, doc: docId })}
              keep={{ q: term, course: selected ?? undefined }}
            />
          </section>
        )}

        {openDoc && (
          <section className="pane doc">
            <DocumentPane
              doc={openDoc}
              closeHref={withParams("/courses", { q: term, course: selected ?? undefined })}
            />
          </section>
        )}
      </div>
    </>
  );
}
