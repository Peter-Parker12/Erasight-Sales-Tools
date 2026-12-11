import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { CHANNEL_LABELS, LEAD_TYPE_LABELS, SOURCE_LABELS, labelOf } from "@/lib/crm-labels";
import { db } from "@/lib/db";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;
  const term = q.trim();

  const leads = await db.lead.findMany({
    where: {
      ...(user.role === "ADMIN" ? {} : { ownerId: user.id }),
      ...(term
        ? { OR: [{ name: { contains: term } }, { phone: { contains: term } }, { email: { contains: term } }] }
        : {}),
    },
    include: { courses: true, owner: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Leads</h1>
        <div className="flex items-center gap-3">
          <form method="GET" action="/leads">
            <input name="q" defaultValue={term} placeholder="Name, phone or email" className="rounded border bg-white px-3 py-2 text-sm" />
          </form>
          <Link href="/leads/new" className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">New lead</Link>
        </div>
      </div>

      {leads.length === 0 ? (
        <p className="text-sm text-slate-500">No leads{term ? " match this search" : " yet"}.</p>
      ) : (
        <table className="w-full overflow-hidden rounded-lg border bg-white text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Phone</th>
              <th className="px-4 py-2">Course</th>
              <th className="px-4 py-2">Type</th>
              <th className="px-4 py-2">Source</th>
              <th className="px-4 py-2">Channel</th>
              {user.role === "ADMIN" && <th className="px-4 py-2">Owner</th>}
              <th className="px-4 py-2">Twenty</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id} className="border-t">
                <td className="px-4 py-2">
                  <Link href={`/leads/${l.id}`} className="font-medium hover:underline">{l.name}</Link>
                </td>
                <td className="px-4 py-2">{l.phone}</td>
                <td className="px-4 py-2">{l.courses.map((c) => c.name).join(", ") || "—"}</td>
                <td className="px-4 py-2">{labelOf(LEAD_TYPE_LABELS, l.leadType)}</td>
                <td className="px-4 py-2">{labelOf(SOURCE_LABELS, l.source)}</td>
                <td className="px-4 py-2">{labelOf(CHANNEL_LABELS, l.channel)}</td>
                {user.role === "ADMIN" && <td className="px-4 py-2">{l.owner.name}</td>}
                <td className="px-4 py-2">{l.syncStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
