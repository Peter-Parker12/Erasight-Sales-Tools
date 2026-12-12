import { authorize } from "@/lib/mcp-api";
import { db } from "@/lib/db";

// GET /api/mcp/courses/:id: one product with its documents and scenarios.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  const { id } = await params;
  const course = await db.course.findUnique({
    where: { id },
    include: {
      documents: { orderBy: { createdAt: "desc" } },
      scenarios: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!course) return Response.json({ error: "Product not found" }, { status: 404 });

  return Response.json({
    id: course.id,
    name: course.name,
    description: course.description,
    startDate: course.startDate,
    endDate: course.endDate,
    documents: course.documents.map((d) => ({
      id: d.id,
      title: d.title,
      fileName: d.fileName,
      searchable: d.extractedText.length > 0,
    })),
    scenarios: course.scenarios.map((s) => ({ id: s.id, title: s.title, body: s.body })),
  });
}
