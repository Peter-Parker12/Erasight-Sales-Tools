import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { CHANNEL_LABELS, LEAD_TYPE_LABELS, SOURCE_LABELS, labelOf } from "@/lib/crm-labels";
import { db } from "@/lib/db";
import { pushLeadToTwenty, updateLead } from "../actions";
import { LeadForm } from "../lead-form";

export default async function LeadDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { error } = await searchParams;

  const lead = await db.lead.findUnique({
    where: { id },
    include: { courses: true, owner: true },
  });
  if (!lead || !(user.role === "ADMIN" || lead.ownerId === user.id)) notFound();

  const courses = await db.course.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  const badge =
    lead.syncStatus === "SYNCED"
      ? "bg-green-100 text-green-800"
      : lead.syncStatus === "ERROR"
        ? "bg-red-100 text-red-800"
        : "bg-amber-100 text-amber-800";

  return (
    <section className="max-w-3xl space-y-6">
      <Link href="/leads" className="text-sm text-slate-500 hover:underline">← Leads</Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{lead.name}</h1>
          <p className="text-sm text-slate-500">
            {lead.phone} · {labelOf(LEAD_TYPE_LABELS, lead.leadType)} · {labelOf(SOURCE_LABELS, lead.source)} ·{" "}
            {labelOf(CHANNEL_LABELS, lead.channel)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`rounded px-2 py-1 text-xs font-medium ${badge}`}>Twenty: {lead.syncStatus}</span>
          <form action={pushLeadToTwenty.bind(null, lead.id)}>
            <button className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">Push to Twenty</button>
          </form>
        </div>
      </div>

      {lead.syncError && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-700">Last sync failed: {lead.syncError}</p>
      )}
      {lead.twentyId && <p className="text-xs text-slate-400">Twenty record: {lead.twentyId}</p>}

      <LeadForm
        action={updateLead.bind(null, lead.id)}
        courses={courses}
        error={error}
        submitLabel="Save changes"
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
    </section>
  );
}
