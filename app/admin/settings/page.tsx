import { requireAdmin } from "@/lib/auth";
import { SETTING, getSetting } from "@/lib/settings";
import { saveTwentySettings, testTwentySettings } from "./actions";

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
    </section>
  );
}
