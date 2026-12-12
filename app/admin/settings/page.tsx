import { requireAdmin } from "@/lib/auth";
import { SETTING, getSetting } from "@/lib/settings";
import { db } from "@/lib/db";
import { saveTwentySettings, testTwentySettings } from "./actions";
import { deleteToneSamples, uploadToneSamples } from "./tone-actions";
import { uploadProductInfo } from "./ai-info-actions";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  await requireAdmin();
  const { message, error } = await searchParams;

  const savedUrl = await getSetting(SETTING.TWENTY_BASE_URL);
  const savedKey = await getSetting(SETTING.TWENTY_API_KEY);
  const baseUrl = savedUrl ?? process.env.TWENTY_BASE_URL ?? "";
  const keyState = savedKey
    ? "Saved in the tool (encrypted)"
    : process.env.TWENTY_API_KEY
      ? "Using the value from .env"
      : "Not set";

  const courses = await db.course.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  const samples = await db.toneSample.findMany({
    select: { sourceFile: true, courseId: true, createdAt: true, course: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  // One row per uploaded file and product.
  const groups = new Map<
    string,
    { sourceFile: string; courseId: string | null; courseName: string | null; count: number }
  >();
  for (const s of samples) {
    const key = `${s.sourceFile}|${s.courseId ?? ""}`;
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { sourceFile: s.sourceFile, courseId: s.courseId, courseName: s.course?.name ?? null, count: 1 });
  }

  return (
    <section className="page max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-slate-500">Connection to your self-hosted Twenty CRM.</p>
      </div>

      {message && <p className="rounded bg-green-50 p-2 text-sm text-green-800">{message}</p>}
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}

      <form action={saveTwentySettings} className="space-y-4 rounded-lg border bg-white p-6">
        <h2 className="font-medium">Twenty</h2>
        <label className="block text-sm">
          Base URL
          <input
            name="baseUrl"
            required
            defaultValue={baseUrl}
            placeholder="https://crm.example.com"
            className="mt-1 w-full rounded border px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          API key
          <input
            name="apiKey"
            type="password"
            autoComplete="off"
            placeholder="Leave blank to keep the current key"
            className="mt-1 w-full rounded border px-3 py-2"
          />
          <span className="mt-1 block text-xs text-slate-500">Status: {keyState}</span>
        </label>
        <button className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">Save</button>
      </form>

      <form action={testTwentySettings}>
        <button className="rounded border bg-white px-4 py-2 text-sm hover:bg-slate-100">Test connection</button>
      </form>

      <div className="space-y-4 rounded-lg border bg-white p-6">
        <div>
          <h2 className="font-medium">Tone samples</h2>
          <p className="text-sm text-slate-500">
            Upload example customer conversations. Separate each conversation with a line of three dashes (---). The
            reply assistant copies the tone of these examples. Use one file per product, or “All products”.
          </p>
        </div>

        <form action={uploadToneSamples} className="grid gap-3">
          <input name="file" type="file" required accept=".txt,.md,.csv,.json,.pdf,.docx" className="text-sm" />
          <div className="flex flex-wrap items-center gap-3">
            <select name="courseId" defaultValue="" className="min-w-0 flex-1 rounded border bg-white px-3 py-2 text-sm">
              <option value="">All products</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button className="whitespace-nowrap rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">
              Upload
            </button>
          </div>
        </form>

        {groups.size === 0 ? (
          <p className="text-sm text-slate-500">No example conversations uploaded yet.</p>
        ) : (
          <ul className="divide-y rounded border">
            {[...groups.values()].map((g) => (
              <li key={`${g.sourceFile}-${g.courseId ?? "all"}`} className="flex items-center justify-between gap-4 p-3 text-sm">
                <span>
                  {g.sourceFile} · {g.courseName ?? "All products"} · {g.count} conversation(s)
                </span>
                <form action={deleteToneSamples.bind(null, g.sourceFile, g.courseId)}>
                  <button className="text-red-600 hover:underline">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-4 rounded-lg border bg-white p-6">
        <div>
          <h2 className="font-medium">Product information for the AI</h2>
          <p className="text-sm text-slate-500">
            Add the facts the reply assistant may use for a product: prices, schedule, policies and course content.
            Each entry is also saved as a product document and shows in the product record.
          </p>
        </div>

        <form action={uploadProductInfo} className="grid gap-3">
          <select name="courseId" required defaultValue="" className="rounded border bg-white px-3 py-2 text-sm">
            <option value="" disabled>Choose a product</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input name="title" placeholder="Title, e.g. Học phí và lịch khai giảng" className="rounded border px-3 py-2 text-sm" />
          <textarea
            name="text"
            rows={6}
            placeholder="Paste the product information here, or upload a file below."
            className="rounded border px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <input name="file" type="file" accept=".pdf,.docx,.txt,.md" className="text-sm" />
            <button className="ml-auto rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">Save</button>
          </div>
        </form>
      </div>
    </section>
  );
}
