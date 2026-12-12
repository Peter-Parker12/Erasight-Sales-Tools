import { authorize, refreshProducts } from "@/lib/mcp-api";
import { db } from "@/lib/db";
import { deleteUpload } from "@/lib/storage";

// DELETE /api/mcp/documents/:id
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  const { id } = await params;
  const doc = await db.document.findUnique({ where: { id } });
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  await db.document.delete({ where: { id } });
  await deleteUpload(doc.filePath);
  refreshProducts();
  return Response.json({ deleted: id });
}
