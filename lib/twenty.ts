import { db } from "./db";
import { normalizeVnPhone } from "./normalize";
import { getTwentyConfig } from "./settings";

/**
 * Thin client for a self-hosted Twenty instance (REST API).
 * Products = Twenty `courses`. Leads = Twenty `leads`.
 *
 * NOTE: endpoint paths, filter syntax and response shapes follow Twenty's REST
 * conventions. Verify them against your instance on first run (see README).
 */

async function twenty<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const { baseUrl, apiKey } = await getTwentyConfig();
  if (!baseUrl || !apiKey) throw new Error("Twenty is not configured. Set the URL and API key in Admin → Settings.");
  const res = await fetch(`${baseUrl}/rest${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Twenty ${init.method ?? "GET"} ${path} failed: ${res.status} ${text.slice(0, 300)}`);
  }
  return text ? (JSON.parse(text) as T) : (null as T);
}

/** Checks the saved URL and key with a one-record request. Never throws. */
export async function testTwentyConnection(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await twenty("/courses?limit=1");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function stripHtml(value: string | null | undefined) {
  return (value ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

type TwentyCourse = {
  id: string;
  name: string;
  courseDescription?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  deletedAt?: string | null;
};

/** Pull courses from Twenty and mirror them locally. Returns how many were synced. */
export async function syncCourses(): Promise<number> {
  const body = await twenty<{ data?: { courses?: TwentyCourse[] } }>("/courses?limit=200");
  const courses = (body?.data?.courses ?? []).filter((c) => !c.deletedAt);
  const now = new Date();

  for (const c of courses) {
    const fields = {
      name: c.name,
      description: stripHtml(c.courseDescription),
      startDate: c.startDate ?? null,
      endDate: c.endDate ?? null,
      syncedAt: now,
    };
    await db.course.upsert({
      where: { twentyId: c.id },
      create: { twentyId: c.id, ...fields },
      update: fields,
    });
  }
  return courses.length;
}

/** Push one local lead to Twenty (create, or update if already linked). Never throws; records the outcome. */
export async function syncLeadToTwenty(leadId: string): Promise<{ ok: boolean; error?: string }> {
  const lead = await db.lead.findUnique({ where: { id: leadId }, include: { courses: true } });
  if (!lead) return { ok: false, error: "Lead not found" };

  const phone = normalizeVnPhone(lead.phone);
  if (!phone) return { ok: false, error: "Phone is not a valid Vietnamese number" };

  const payload = {
    name: lead.name,
    emails: { primaryEmail: lead.email ?? "", additionalEmails: [] },
    phones: {
      primaryPhoneNumber: phone.national,
      primaryPhoneCountryCode: "VN",
      primaryPhoneCallingCode: "+84",
      additionalPhones: [],
    },
    source: lead.source,
    channel: lead.channel,
    leadType: lead.leadType,
    courseList: lead.courses.map((c) => c.name),
  };

  try {
    let twentyId = lead.twentyId;

    if (!twentyId) {
      // Dedupe on phone before creating a new lead in Twenty.
      const filter = encodeURIComponent(`phones.primaryPhoneNumber[eq]:"${phone.national}"`);
      const found = await twenty<{ data?: { leads?: Array<{ id: string }> } }>(`/leads?filter=${filter}&limit=1`);
      twentyId = found?.data?.leads?.[0]?.id ?? null;
    }

    if (twentyId) {
      await twenty(`/leads/${twentyId}`, { method: "PATCH", body: JSON.stringify(payload) });
    } else {
      const created = await twenty<{ data?: { createLead?: { id: string } } }>("/leads", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      twentyId = created?.data?.createLead?.id ?? null;
      if (!twentyId) throw new Error("Twenty did not return an id for the new lead");
    }

    await db.lead.update({
      where: { id: leadId },
      data: { twentyId, syncStatus: "SYNCED", syncError: null },
    });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db.lead.update({
      where: { id: leadId },
      data: { syncStatus: "ERROR", syncError: message.slice(0, 500) },
    });
    return { ok: false, error: message };
  }
}
