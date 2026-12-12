"use server";

import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { askClaude, buildPrompt, pickTone, retrieve, type Source } from "@/lib/assistant";

export type AskState = {
  question?: string;
  answer?: string;
  sources?: Source[];
  error?: string;
};

export async function askAssistant(_previous: AskState, formData: FormData): Promise<AskState> {
  const user = await requireUser();
  const question = String(formData.get("question") ?? "").trim();
  if (!question) return { error: "Type the customer's message or your question first." };

  let courseId = String(formData.get("courseId") ?? "") || null;
  const requestedLeadId = String(formData.get("leadId") ?? "") || null;

  // Agents can only use leads they own. Admins can use any lead.
  const lead = requestedLeadId
    ? await db.lead.findUnique({
        where: { id: requestedLeadId },
        include: { courses: { select: { id: true, name: true } } },
      })
    : null;
  const visibleLead = lead && (user.role === "ADMIN" || lead.ownerId === user.id) ? lead : null;
  courseId = courseId ?? visibleLead?.courses[0]?.id ?? null;

  const product = courseId ? await db.course.findUnique({ where: { id: courseId }, select: { name: true } }) : null;
  const customer = visibleLead
    ? [
        `name: ${visibleLead.name}`,
        `phone: ${visibleLead.phone}`,
        visibleLead.email && `email: ${visibleLead.email}`,
        visibleLead.leadType && `lead type: ${visibleLead.leadType}`,
        visibleLead.source && `source: ${visibleLead.source}`,
        visibleLead.courses.length && `interested in: ${visibleLead.courses.map((c) => c.name).join(", ")}`,
      ]
        .filter(Boolean)
        .join("\n")
    : null;

  try {
    const [sources, tone] = await Promise.all([retrieve(question, courseId), pickTone(courseId)]);
    const prompt = buildPrompt({
      question,
      customer,
      productName: product?.name ?? null,
      sources,
      tone: tone.map((t) => ({ title: t.title, body: t.body })),
    });
    const answer = await askClaude(prompt);

    await db.chatLog.create({
      data: {
        userId: user.id,
        courseId,
        leadId: visibleLead?.id ?? null,
        question,
        answer,
        sources: JSON.stringify(sources.map((s) => ({ kind: s.kind, id: s.id, title: s.title }))),
        toneCount: tone.length,
      },
    });
    return { question, answer, sources };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The assistant failed";
    await db.chatLog.create({
      data: { userId: user.id, courseId, leadId: visibleLead?.id ?? null, question, answer: "", error: message },
    });
    return { question, error: message };
  }
}
