import Link from "next/link";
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
    <label>
      {label}
      <select className="input" name={name} defaultValue={value ?? ""}>
        <option value="">—</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {labels[o] ?? o}
          </option>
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
  cancelHref,
}: {
  action: (formData: FormData) => Promise<void>;
  lead?: LeadValues;
  courses: { id: string; name: string }[];
  error?: string;
  submitLabel: string;
  cancelHref?: string;
}) {
  return (
    <form action={action} className="form">
      {error && <div className="err">{error}</div>}

      <label>
        Name *
        <input className="input" name="name" required defaultValue={lead?.name ?? ""} />
      </label>
      <label>
        Phone * <span className="muted">(Vietnamese, e.g. 0338 363 418)</span>
        <input className="input" name="phone" required defaultValue={lead?.phone ?? ""} />
      </label>
      <label>
        Email
        <input className="input" name="email" type="email" defaultValue={lead?.email ?? ""} />
      </label>
      <SelectField name="leadType" label="Lead type" options={LEAD_TYPE_OPTIONS} labels={LEAD_TYPE_LABELS} value={lead?.leadType} />
      <SelectField name="source" label="Source" options={SOURCE_OPTIONS} labels={SOURCE_LABELS} value={lead?.source} />
      <SelectField name="channel" label="Channel" options={CHANNEL_OPTIONS} labels={CHANNEL_LABELS} value={lead?.channel} />

      <div>
        <span className="muted">Course</span>
        {courses.length === 0 ? (
          <p className="muted">No courses yet. Sync them from Twenty first.</p>
        ) : (
          courses.map((c) => (
            <label key={c.id} className="check">
              <input
                type="checkbox"
                name="courseIds"
                value={c.id}
                defaultChecked={lead?.courseIds?.includes(c.id) ?? false}
              />
              {c.name}
            </label>
          ))
        )}
      </div>

      <div className="row-flex">
        <button className="btn primary">{submitLabel}</button>
        {cancelHref && <Link className="btn" href={cancelHref}>Cancel</Link>}
      </div>
    </form>
  );
}
