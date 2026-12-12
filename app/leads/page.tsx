import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { CHANNEL_LABELS, LEAD_TYPE_LABELS, SOURCE_LABELS, labelOf } from "@/lib/crm-labels";
import { db } from "@/lib/db";
import { formatPhone, withParams } from "@/lib/format";
import { leadScope, loadDocument, loadProduct } from "@/lib/views";
import { TopBar } from "@/components/top-bar";
import { ProductPane } from "@/components/product-pane";
import { DocumentPane } from "@/components/document-pane";
import { pushLeadToTwenty, updateLead } from "./actions";
import { LeadForm } from "./lead-form";

type SearchParams = {
  q?: string;
  lead?: string;
  course?: string;
  edit?: string;
  error?: string;
  productError?: string;
  sq?: string;
  doc?: string;
};

function StatusChip({ status }: { status: string }) {
  const tone = status === "SYNCED" ? "ok" : status === "ERROR" ? "err" : "warn";
  return <span className={`chip ${tone}`}>{status}</span>;
}

// Three panes side by side: lead list, customer record, product record.
export default async function LeadsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const term = (sp.q ?? "").trim();
  const isAdmin = user.role === "ADMIN";

  const leads = await db.lead.findMany({
    where: {
      ...leadScope(user),
      ...(term
        ? { OR: [{ name: { contains: term } }, { phone: { contains: term } }, { email: { contains: term } }] }
        : {}),
    },
    include: { courses: { select: { id: true, name: true } }, owner: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const lead = leads.find((l) => l.id === sp.lead) ?? leads[0] ?? null;
  const editing = Boolean(lead) && sp.edit === "1";

  // Links keep the search term and the selected lead, and can add or override one param.
  const leadBase = (extra: Record<string, string | null | undefined> = {}) =>
    withParams("/leads", { q: term, lead: lead?.id, ...extra });

  // The product follows the lead's first course unless one was picked. "none" hides the pane.
  const courseId = sp.course === "none" ? null : (sp.course ?? lead?.courses[0]?.id ?? null);

  const openDoc = sp.doc ? await loadDocument(sp.doc) : null;
  const [product, courses] = await Promise.all([
    courseId ? loadProduct(courseId, user) : null,
    db.course.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <>
      <TopBar title="Leads" search={{ action: "/leads", q: term, placeholder: "Filter leads by name, phone or email" }}>
        <Link className="btn primary" href="/leads/new">New lead</Link>
      </TopBar>

      <div className="panes">
        <section className="pane list">
          <div className="phead">
            <h2>Leads</h2>
            <span className="muted">{leads.length} records</span>
          </div>
          <div className="scroll">
            {leads.length === 0 ? (
              <div className="empty">No leads{term ? " match this search" : " yet"}.</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Course</th>
                    <th>Lead type</th>
                    <th>Source</th>
                    <th>Channel</th>
                    {isAdmin && <th>Owner</th>}
                    <th>Twenty</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l.id} className={`row${lead?.id === l.id ? " sel" : ""}`}>
                      <td>
                        <Link href={withParams("/leads", { q: term, lead: l.id })}>{l.name}</Link>
                      </td>
                      <td>{formatPhone(l.phone)}</td>
                      <td>{l.courses.map((c) => c.name).join(", ") || "—"}</td>
                      <td>{labelOf(LEAD_TYPE_LABELS, l.leadType)}</td>
                      <td>{labelOf(SOURCE_LABELS, l.source)}</td>
                      <td>{labelOf(CHANNEL_LABELS, l.channel)}</td>
                      {isAdmin && <td>{l.owner.name}</td>}
                      <td>
                        <StatusChip status={l.syncStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="pane rec">
          {lead ? (
            <>
              <div className="phead">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h2>{lead.name}</h2>
                  <div className="muted">
                    {formatPhone(lead.phone)}
                    {lead.email && ` · ${lead.email}`}
                  </div>
                </div>
                <StatusChip status={lead.syncStatus} />
                {editing ? (
                  <Link className="btn" href={leadBase()}>Cancel</Link>
                ) : (
                  <>
                    <Link className="btn" href={leadBase({ edit: "1" })}>Edit</Link>
                    <form action={pushLeadToTwenty.bind(null, lead.id)}>
                      <button className="btn primary">Push to Twenty</button>
                    </form>
                  </>
                )}
              </div>

              <div className="body">
                {lead.syncError && !editing && (
                  <div className="err">Last Twenty sync failed: {lead.syncError}</div>
                )}

                {editing ? (
                  <LeadForm
                    action={updateLead.bind(null, lead.id)}
                    courses={courses}
                    error={sp.error}
                    submitLabel="Save changes"
                    cancelHref={leadBase()}
                    lead={{
                      name: lead.name,
                      email: lead.email,
                      phone: lead.phone,
                      source: lead.source,
                      channel: lead.channel,
                      leadType: lead.leadType,
                      courseIds: lead.courses.map((c) => c.id),
                    }}
                  />
                ) : (
                  <>
                    <dl>
                      <div className="field">
                        <dt>Phone</dt>
                        <dd>{formatPhone(lead.phone)}</dd>
                      </div>
                      <div className="field">
                        <dt>Email</dt>
                        <dd>{lead.email || "—"}</dd>
                      </div>
                      <div className="field">
                        <dt>Lead type</dt>
                        <dd>{labelOf(LEAD_TYPE_LABELS, lead.leadType)}</dd>
                      </div>
                      <div className="field">
                        <dt>Source</dt>
                        <dd>{labelOf(SOURCE_LABELS, lead.source)}</dd>
                      </div>
                      <div className="field">
                        <dt>Channel</dt>
                        <dd>{labelOf(CHANNEL_LABELS, lead.channel)}</dd>
                      </div>
                      <div className="field">
                        <dt>Course</dt>
                        <dd>
                          {lead.courses.length === 0 && "—"}
                          {lead.courses.map((c) => (
                            <Link key={c.id} className="chip" href={leadBase({ course: c.id })}>
                              {c.name} ↗
                            </Link>
                          ))}
                        </dd>
                      </div>
                      {isAdmin && (
                        <div className="field">
                          <dt>Owner</dt>
                          <dd>{lead.owner.name}</dd>
                        </div>
                      )}
                      {lead.twentyId && (
                        <div className="field">
                          <dt>Twenty ID</dt>
                          <dd className="muted">{lead.twentyId}</dd>
                        </div>
                      )}
                    </dl>
                    <p className="muted">Click a course to open its product record next to this customer.</p>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="empty">
              {leads.length === 0 ? "No leads yet. Click New lead to add one." : "Select a lead."}
            </div>
          )}
        </section>

        {courseId && (
          <section className="pane prod">
            <ProductPane
              product={product}
              courses={courses}
              isAdmin={isAdmin}
              hrefFor={(id) => leadBase({ course: id })}
              closeHref={leadBase({ course: "none" })}
              productError={sp.productError}
              scenarioQuery={sp.sq}
              openHref={(docId) => leadBase({ course: courseId ?? undefined, doc: docId })}
              keep={{ q: term, lead: lead?.id, course: courseId ?? undefined }}
            />
          </section>
        )}

        {openDoc && (
          <section className="pane doc">
            <DocumentPane doc={openDoc} closeHref={leadBase({ course: courseId ?? undefined })} />
          </section>
        )}
      </div>
    </>
  );
}
