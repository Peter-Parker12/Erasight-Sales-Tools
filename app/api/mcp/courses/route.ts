import { authorize } from "@/lib/mcp-api";
import { db } from "@/lib/db";

// GET /api/mcp/courses: every product with its document and scenario counts.
export async function GET(request: Request) {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  const courses = await db.course.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { documents: true, scenarios: true } } },
  });
  return Response.json({
    courses: courses.map((c) => ({
      id: c.id,
      name: c.name,
      startDate: c.startDate,
      endDate: c.endDate,
      documents: c._count.documents,
      scenarios: c._count.scenarios,
    })),
  });
}
