import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { syncCoursesFromTwenty } from "./actions";

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ synced?: string; error?: string }>;
}) {
  const user = await requireUser();
  const { synced, error } = await searchParams;
  const courses = await db.course.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { documents: true, scenarios: true } } },
  });
  const lastSynced = courses.reduce<Date | null>(
    (latest, c) => (!latest || c.syncedAt > latest ? c.syncedAt : latest),
    null,
  );

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Products (courses)</h1>
          <p className="text-sm text-slate-500">
            Synced from Twenty{lastSynced ? ` · last sync ${lastSynced.toLocaleString("en-GB")}` : ""}
          </p>
        </div>
        {user.role === "ADMIN" && (
          <form action={syncCoursesFromTwenty}>
            <button className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">
              Sync from Twenty
            </button>
          </form>
        )}
      </div>

      {synced && <p className="rounded bg-green-50 p-2 text-sm text-green-800">Synced {synced} course(s) from Twenty.</p>}
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}

      {courses.length === 0 ? (
        <p className="text-sm text-slate-500">No courses yet. Click “Sync from Twenty” to import them.</p>
      ) : (
        <table className="w-full overflow-hidden rounded-lg border bg-white text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="px-4 py-2">Course</th>
              <th className="px-4 py-2">Start</th>
              <th className="px-4 py-2">Documents</th>
              <th className="px-4 py-2">Scenarios</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.id} className="border-t">
                <td className="px-4 py-2">
                  <Link href={`/courses/${c.id}`} className="font-medium hover:underline">{c.name}</Link>
                </td>
                <td className="px-4 py-2">{c.startDate ?? "—"}</td>
                <td className="px-4 py-2">{c._count.documents}</td>
                <td className="px-4 py-2">{c._count.scenarios}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
