import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { TopBar } from "@/components/top-bar";
import { createLead } from "../actions";
import { LeadForm } from "../lead-form";

export default async function NewLeadPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser();
  const { error } = await searchParams;
  const courses = await db.course.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <>
      <TopBar title="New lead">
        <Link className="btn" href="/leads">← Leads</Link>
      </TopBar>
      <section className="page narrow">
        <LeadForm action={createLead} courses={courses} error={error} submitLabel="Save lead" cancelHref="/leads" />
      </section>
    </>
  );
}
