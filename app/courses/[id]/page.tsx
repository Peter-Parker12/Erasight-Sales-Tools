import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { createScenario, deleteDocument, deleteScenario, updateScenario, uploadDocument } from "../actions";

export default async function CoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const { id } = await params;
  const { error } = await searchParams;

  const course = await db.course.findUnique({
    where: { id },
    include: {
      documents: { orderBy: { createdAt: "desc" } },
      scenarios: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!course) notFound();

  return (
    <section className="space-y-10">
      <div>
        <Link href="/courses" className="text-sm text-slate-500 hover:underline">← All courses</Link>
        <h1 className="mt-2 text-2xl font-semibold">{course.name}</h1>
        <p className="text-sm text-slate-500">
          {[course.startDate && `Starts ${course.startDate}`, course.endDate && `Ends ${course.endDate}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {course.description && <p className="mt-3 max-w-3xl text-sm text-slate-700">{course.description}</p>}
      </div>

      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}

      {/* Documents */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Documents</h2>
        {course.documents.length === 0 ? (
          <p className="text-sm text-slate-500">No documents yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-white">
            {course.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-4 p-3">
                <div>
                  <a href={`/documents/${d.id}`} target="_blank" className="font-medium hover:underline">{d.title}</a>
                  <div className="text-xs text-slate-500">
                    {d.fileName} · {d.extractedText ? "searchable" : "not searchable (no text extracted)"}
                  </div>
                </div>
                {isAdmin && (
                  <form action={deleteDocument.bind(null, course.id, d.id)}>
                    <button className="text-sm text-red-600 hover:underline">Delete</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {isAdmin && (
          <form action={uploadDocument.bind(null, course.id)} className="grid gap-3 rounded-lg border bg-white p-4 md:grid-cols-[1fr_1fr_auto]">
            <input name="title" placeholder="Document title (optional)" className="rounded border px-3 py-2 text-sm" />
            <input name="file" type="file" required accept=".pdf,.docx,.txt,.md,.pptx" className="text-sm" />
            <button className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">Upload</button>
          </form>
        )}
      </div>

      {/* Scenarios */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Scenarios</h2>
        {course.scenarios.length === 0 && <p className="text-sm text-slate-500">No scenarios yet.</p>}

        {course.scenarios.map((s) => (
          <article key={s.id} id={`scenario-${s.id}`} className="space-y-3 rounded-lg border bg-white p-4">
            {isAdmin ? (
              <form action={updateScenario.bind(null, course.id, s.id)} className="space-y-2">
                <input name="title" defaultValue={s.title} required className="w-full rounded border px-3 py-2 font-medium" />
                <textarea name="body" defaultValue={s.body} rows={6} className="w-full rounded border px-3 py-2 text-sm" />
                <div className="flex items-center justify-between">
                  <button className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">Save</button>
                  <button formAction={deleteScenario.bind(null, course.id, s.id)} className="text-sm text-red-600 hover:underline">
                    Delete
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h3 className="font-medium">{s.title}</h3>
                <p className="whitespace-pre-wrap text-sm text-slate-700">{s.body}</p>
              </>
            )}
          </article>
        ))}

        {isAdmin && (
          <form action={createScenario.bind(null, course.id)} className="space-y-2 rounded-lg border border-dashed bg-white p-4">
            <h3 className="text-sm font-medium">New scenario</h3>
            <input name="title" required placeholder="Scenario title, e.g. Price objection" className="w-full rounded border px-3 py-2 text-sm" />
            <textarea name="body" rows={5} placeholder="Steps, talk track, key points…" className="w-full rounded border px-3 py-2 text-sm" />
            <button className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">Add scenario</button>
          </form>
        )}
      </div>
    </section>
  );
}
