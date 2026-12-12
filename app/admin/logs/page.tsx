import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { withParams } from "@/lib/format";

type Source = { kind: string; id: string; title: string };

function parseSources(json: string): Source[] {
  try {
    const value = JSON.parse(json);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

// Every question put to the reply assistant, newest first. Filter by agent with ?user=<id>.
export default async function ChatLogPage({ searchParams }: { searchParams: Promise<{ user?: string }> }) {
  await requireAdmin();
  const { user: userId } = await searchParams;

  const [logs, users, courses] = await Promise.all([
    db.chatLog.findMany({
      where: userId ? { userId } : {},
      orderBy: { createdAt: "desc" },
      take: 300,
      include: { user: { select: { name: true } } },
    }),
    db.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.course.findMany({ select: { id: true, name: true } }),
  ]);
  const courseName = new Map(courses.map((c) => [c.id, c.name]));

  return (
    <section className="page space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Chat log</h1>
          <p className="text-sm text-slate-500">Every question put to the reply assistant, and the draft it returned.</p>
        </div>
        <form method="GET" action="/admin/logs" className="flex items-center gap-2 text-sm">
          <select name="user" defaultValue={userId ?? ""} className="rounded border bg-white px-3 py-2">
            <option value="">All agents</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          <button className="rounded border bg-white px-3 py-2 hover:bg-slate-100">Filter</button>
        </form>
      </div>

      {logs.length === 0 ? (
        <p className="text-sm text-slate-500">No questions have been asked yet.</p>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const sources = parseSources(log.sources);
            return (
              <article key={log.id} className="space-y-2 rounded-lg border bg-white p-4 text-sm">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>{log.createdAt.toLocaleString("en-GB")}</span>
                  <Link href={withParams("/admin/logs", { user: log.userId })} className="hover:underline">
                    {log.user.name}
                  </Link>
                  {log.courseId && <span>Product: {courseName.get(log.courseId) ?? "(deleted)"}</span>}
                  {log.leadId && <span>Lead: {log.leadId}</span>}
                  <span>Tone examples: {log.toneCount}</span>
                </div>

                <div>
                  <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Question</div>
                  <p className="whitespace-pre-wrap">{log.question}</p>
                </div>

                {log.error ? (
                  <p className="rounded bg-red-50 p-2 text-red-700">Failed: {log.error}</p>
                ) : (
                  <details>
                    <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-slate-500">
                      Draft reply
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-3">{log.answer}</p>
                  </details>
                )}

                {sources.length > 0 && (
                  <div className="text-xs text-slate-500">
                    Sources: {sources.map((s) => `${s.kind}: ${s.title}`).join(" · ")}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
