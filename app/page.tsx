import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

function snippet(text: string, term: string) {
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx < 0) return text.slice(0, 160);
  const start = Math.max(0, idx - 80);
  const end = Math.min(text.length, idx + term.length + 120);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string }>;
}) {
  await requireUser();
  const { q = "", error } = await searchParams;
  const term = q.trim();

  if (!term) {
    const courses = await db.course.findMany({ orderBy: { name: "asc" } });
    return (
      <section className="space-y-6">
        <SearchBox q="" />
        {error === "forbidden" && <p className="text-sm text-red-700">That page is for admins.</p>}
        <div>
          <h2 className="mb-3 font-semibold">Products (courses)</h2>
          {courses.length === 0 ? (
            <p className="text-sm text-slate-500">No courses yet. An admin needs to sync them from Twenty.</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {courses.map((c) => (
                <li key={c.id}>
                  <Link href={`/courses/${c.id}`} className="block rounded-lg border bg-white p-4 hover:border-slate-400">
                    <div className="font-medium">{c.name}</div>
                    {c.description && <div className="mt-1 line-clamp-2 text-sm text-slate-600">{c.description}</div>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    );
  }

  const [courses, documents, scenarios] = await Promise.all([
    db.course.findMany({
      where: { OR: [{ name: { contains: term } }, { description: { contains: term } }] },
      orderBy: { name: "asc" },
      take: 20,
    }),
    db.document.findMany({
      where: { OR: [{ title: { contains: term } }, { extractedText: { contains: term } }] },
      include: { course: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db.scenario.findMany({
      where: { OR: [{ title: { contains: term } }, { body: { contains: term } }] },
      include: { course: true },
      orderBy: { updatedAt: "desc" },
      take: 30,
    }),
  ]);

  const total = courses.length + documents.length + scenarios.length;

  return (
    <section className="space-y-6">
      <SearchBox q={term} />
      <p className="text-sm text-slate-500">{total} result{total === 1 ? "" : "s"} for “{term}”</p>

      {courses.length > 0 && (
        <Group title="Products">
          {courses.map((c) => (
            <Result key={c.id} href={`/courses/${c.id}`} title={c.name} meta="Product" />
          ))}
        </Group>
      )}

      {scenarios.length > 0 && (
        <Group title="Scenarios">
          {scenarios.map((s) => (
            <Result
              key={s.id}
              href={`/courses/${s.courseId}#scenario-${s.id}`}
              title={s.title}
              meta={`${s.course.name} · Scenario`}
              body={snippet(s.body, term)}
            />
          ))}
        </Group>
      )}

      {documents.length > 0 && (
        <Group title="Documents">
          {documents.map((d) => (
            <Result
              key={d.id}
              href={`/documents/${d.id}`}
              title={d.title}
              meta={`${d.course.name} · ${d.fileName}`}
              body={d.extractedText ? snippet(d.extractedText, term) : undefined}
            />
          ))}
        </Group>
      )}
    </section>
  );
}

function SearchBox({ q }: { q: string }) {
  return (
    <form method="GET" action="/">
      <input
        name="q"
        defaultValue={q}
        autoFocus
        placeholder="Search products, scenarios and documents…"
        className="w-full rounded-lg border bg-white px-4 py-3 text-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
      />
    </form>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      <ul className="divide-y rounded-lg border bg-white">{children}</ul>
    </div>
  );
}

function Result({ href, title, meta, body }: { href: string; title: string; meta: string; body?: string }) {
  return (
    <li className="p-4">
      <Link href={href} className="font-medium hover:underline">{title}</Link>
      <div className="text-xs text-slate-500">{meta}</div>
      {body && <p className="mt-1 text-sm text-slate-700">{body}</p>}
    </li>
  );
}
