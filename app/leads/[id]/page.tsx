import { redirect } from "next/navigation";
import { withParams } from "@/lib/format";

// Lead records now open beside the list, on the Leads page.
export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(withParams("/leads", { lead: id }));
}
