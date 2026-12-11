"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { CHANNEL_OPTIONS, LEAD_TYPE_OPTIONS, SOURCE_OPTIONS } from "@/lib/crm-labels";
import { db } from "@/lib/db";
import { withParams } from "@/lib/format";
import { isValidEmail, normalizeVnPhone } from "@/lib/normalize";
import { syncLeadToTwenty } from "@/lib/twenty";

function pick(value: FormDataEntryValue | null, allowed: readonly string[]) {
  const v = String(value ?? "");
  return allowed.includes(v) ? v : null;
}

type ParsedLead = {
  name: string;
  email: string | null;
  phone: string;
  source: string | null;
  channel: string | null;
  leadType: string | null;
  courseIds: string[];
};
type ParseResult = { error: string } | { data: ParsedLead };

function parseLead(formData: FormData): ParseResult {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = normalizeVnPhone(String(formData.get("phone") ?? ""));

  if (!name) return { error: "Name is required" };
  if (!phone) return { error: "Enter a valid Vietnamese phone number" };
  if (email && !isValidEmail(email)) return { error: "Email looks invalid" };

  return {
    data: {
      name,
      email: email || null,
      phone: phone.e164,
      source: pick(formData.get("source"), SOURCE_OPTIONS),
      channel: pick(formData.get("channel"), CHANNEL_OPTIONS),
      leadType: pick(formData.get("leadType"), LEAD_TYPE_OPTIONS),
      courseIds: formData.getAll("courseIds").map(String),
    },
  };
}

export async function createLead(formData: FormData) {
  const user = await requireUser();
  const parsed = parseLead(formData);
  if ("error" in parsed) redirect(`/leads/new?error=${encodeURIComponent(parsed.error)}`);

  const { courseIds, ...fields } = parsed.data;
  const lead = await db.lead.create({
    data: {
      ...fields,
      ownerId: user.id,
      courses: { connect: courseIds.map((id) => ({ id })) },
    },
  });
  revalidatePath("/leads");
  redirect(withParams("/leads", { lead: lead.id }));
}

export async function updateLead(leadId: string, formData: FormData) {
  const user = await requireUser();
  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead || !(user.role === "ADMIN" || lead.ownerId === user.id)) notFound();

  const parsed = parseLead(formData);
  if ("error" in parsed) {
    redirect(withParams("/leads", { lead: leadId, edit: "1", error: parsed.error }));
  }

  const { courseIds, ...fields } = parsed.data;
  await db.lead.update({
    where: { id: leadId },
    data: {
      ...fields,
      // Edited locally, so Twenty is out of date until the next push.
      syncStatus: "LOCAL",
      courses: { set: courseIds.map((id) => ({ id })) },
    },
  });
  revalidatePath("/leads");
  redirect(withParams("/leads", { lead: leadId }));
}

export async function pushLeadToTwenty(leadId: string) {
  const user = await requireUser();
  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead || !(user.role === "ADMIN" || lead.ownerId === user.id)) notFound();

  await syncLeadToTwenty(leadId);
  revalidatePath("/leads");
  redirect(withParams("/leads", { lead: leadId }));
}
