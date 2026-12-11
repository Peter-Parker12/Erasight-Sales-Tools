import {
  CHANNEL_LABELS,
  CHANNEL_OPTIONS,
  LEAD_TYPE_LABELS,
  LEAD_TYPE_OPTIONS,
  SOURCE_LABELS,
  SOURCE_OPTIONS,
} from "@/lib/crm-labels";

type LeadValues = {
  name?: string;
  email?: string | null;
  phone?: string;
  source?: string | null;
  channel?: string | null;
  leadType?: string | null;
  courseIds?: string[];
};

function SelectField({
  name,
  label,
  options,
  labels,
  value,
}: {
  name: string;
  label: string;
  options: readonly string[];
  labels: Record<string, string>;
  value?: string | null;
}) {
  return (
    <label className="block text-sm">
      {label}
      <select name={name} defaultValue={value ?? ""} className="mt-1 w-full rounded border bg-white px-3 py-2">
        <option value="">—</option>
        {options.map((o) => (
          <option key={o} value={o}>{labels[o] ?? o}</option>
        ))}
      </select>
    </label>
  );
}

export function LeadForm({
  action,
  lead,
  courses,
  error,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  lead?: LeadValues;
  courses: { id: string; name: string }[];
  error?: string;
  submitLabel: string;
}) {
  return (
    <form action={action} className="space-y-5 rounded-lg border bg-white p-6">
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm">
          Name *
          <input name="name" required defaultValue={lead?.name ?? ""} className="mt-1 w-full rounded border px-3 py-2" />
        </label>
        <label className="block text-sm">
          Phone * <span className="text-slate-400">(Vietnamese, e.g. 0338 363 418)</span>
          <input name="phone" required defaultValue={lead?.phone ?? ""} className="mt-1 w-full rounded border px-3 py-2" />
        </label>
        <label className="block text-sm">
          Email
          <input name="email" type="email" defaultValue={lead?.email ?? ""} className="mt-1 w-full rounded border px-3 py-2" />
        </label>
        <SelectField name="leadType" label="Lead type" options={LEAD_TYPE_OPTIONS} labels={LEAD_TYPE_LABELS} value={lead?.leadType} />
        <SelectField name="source" label="Source" options={SOURCE_OPTIONS} labels={SOURCE_LABELS} value={lead?.source} />
        <SelectField name="channel" label="Channel" options={CHANNEL_OPTIONS} labels={CHANNEL_LABELS} value={lead?.channel} />
      </div>

      <fieldset className="text-sm">
        <legend className="mb-2">Course</legend>
        {courses.length === 0 ? (
          <p className="text-slate-500">No courses yet. Sync them from Twenty first.</p>
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {courses.map((c) => (
              <label key={c.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="courseIds"
                  value={c.id}
                  defaultChecked={lead?.courseIds?.includes(c.id) ?? false}
                />
                {c.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <button className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">{submitLabel}</button>
    </form>
  );
}
