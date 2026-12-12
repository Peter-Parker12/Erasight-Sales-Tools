import { authorize, readBody, refreshProducts, text } from "@/lib/mcp-api";
import { db } from "@/lib/db";

// PATCH /api/mcp/scenarios/:id  body: { title?, body? }
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  const body = await readBody(request);
  if (body instanceof Response) return body;

  const { id } = await params;
  const title = text(body, "title");
  const scenarioBody = text(body, "body");
  if (title === "") return Response.json({ error: "title cannot be empty" }, { status: 400 });
  if (title === undefined && scenarioBody === undefined) {
    return Response.json({ error: "Send title and/or body" }, { status: 400 });
  }

  const existing = await db.scenario.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return Response.json({ error: "Scenario not found" }, { status: 404 });

  const scenario = await db.scenario.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(scenarioBody !== undefined && { body: scenarioBody }),
    },
  });
  refreshProducts();
  return Response.json({ id: scenario.id, title: scenario.title, body: scenario.body });
}

// DELETE /api/mcp/scenarios/:id
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  const { id } = await params;
  const existing = await db.scenario.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return Response.json({ error: "Scenario not found" }, { status: 404 });

  await db.scenario.delete({ where: { id } });
  refreshProducts();
  return Response.json({ deleted: id });
}
