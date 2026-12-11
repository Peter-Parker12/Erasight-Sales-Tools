import { redirect } from "next/navigation";
import { withParams } from "@/lib/format";

// Product records now open beside the list, on the Products page.
export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(withParams("/courses", { course: id }));
}
