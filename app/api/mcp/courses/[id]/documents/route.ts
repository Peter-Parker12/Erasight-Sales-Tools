import { authorize, readBody, refreshProducts, text } from "@/lib/mcp-api";
import { db } from "@/lib/db";
import { extractText } from "@/lib/extract";
import { saveUpload } from "@/lib/storage";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

// POST /api/mcp/courses/:id/documents
// body: { fileName, contentBase64, mimeType?, title? }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  const body = await readBody(request);
  if (body instanceof Response) return body;

  const { id } = await params;
  const fileName = text(body, "fileName");
  const contentBase64 = text(body, "contentBase64");
  if (!fileName || !contentBase64) {
    return Response.json({ error: "fileName and contentBase64 are required" }, { status: 400 });
  }

  const course = await db.course.findUnique({ where: { id }, select: { id: true } });
  if (!course) return Response.json({ error: "Product not found" }, { status: 404 });

  const buffer = Buffer.from(contentBase64, "base64");
  if (buffer.length === 0) return Response.json({ error: "File content is empty" }, { status: 400 });
  if (buffer.length > MAX_UPLOAD_BYTES) return Response.json({ error: "File is larger than 25 MB" }, { status: 413 });

  const mimeType = text(body, "mimeType") || "application/octet-stream";
  let filePath: string;
  try {
    filePath = await saveUpload(fileName, buffer, mimeType);
  } catch (error) {
    // Usually means the file storage (S3 / Garage) is not configured or not reachable.
    const message = error instanceof Error ? error.message : "File storage failed";
    return Response.json({ error: `File storage failed: ${message}` }, { status: 503 });
  }
  const extractedText = await extractText(buffer, fileName, mimeType);

  const doc = await db.document.create({
    data: {
      courseId: id,
      title: text(body, "title") || fileName,
      fileName,
      filePath,
      mimeType,
      extractedText,
      uploadedById: auth.id,
    },
  });
  refreshProducts();
  return Response.json(
    { id: doc.id, title: doc.title, fileName: doc.fileName, searchable: extractedText.length > 0 },
    { status: 201 },
  );
}
