import { authorize, readBody, refreshProducts, text } from "@/lib/mcp-api";
import { db } from "@/lib/db";

// POST /api/mcp/courses/:id/scenarios  body: { title, body }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  const body = await readBody(request);
  if (body instanceof Response) return body;

  const { id } = await params;
  const title = text(body, "title");
  if (!title) return Response.json({ error: "title is required" }, { status: 400 });

  const course = await db.course.findUnique({ where: { id }, select: { id: true } });
  if (!course) return Response.json({ error: "Product not found" }, { status: 404 });

  const scenario = await db.scenario.create({
    data: { courseId: id, title, body: text(body, "body") ?? "", createdById: auth.id },
  });
  refreshProducts();
  return Response.json({ id: scenario.id, title: scenario.title, body: scenario.body }, { status: 201 });
}
