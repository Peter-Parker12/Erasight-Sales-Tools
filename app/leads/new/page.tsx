import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { createLead } from "../actions";
import { LeadForm } from "../lead-form";

export default async function NewLeadPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser();
  const { error } = await searchParams;
  const courses = await db.course.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <section className="max-w-3xl space-y-4">
      <Link href="/leads" className="text-sm text-slate-500 hover:underline">← Leads</Link>
      <h1 className="text-2xl font-semibold">New lead</h1>
      <LeadForm action={createLead} courses={courses} error={error} submitLabel="Save lead" />
    </section>
  );
}
