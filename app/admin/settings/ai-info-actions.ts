"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { extractText } from "@/lib/extract";
import { saveUpload } from "@/lib/storage";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function infoUrl(text: string, isError = false) {
  return `/admin/settings?${isError ? "error" : "message"}=${encodeURIComponent(text)}`;
}

// Adds product information the reply assistant can read. It is saved as a product
// document, so it also shows in the product record. Either a file or pasted text.
export async function uploadProductInfo(formData: FormData) {
  const admin = await requireAdmin();
  const courseId = String(formData.get("courseId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const pasted = String(formData.get("text") ?? "").trim();
  const file = formData.get("file");
  const hasFile = file instanceof File && file.size > 0;

  if (!courseId) redirect(infoUrl("Choose a product", true));
  if (!hasFile && !pasted) redirect(infoUrl("Upload a file or paste the product information", true));

  const course = await db.course.findUnique({ where: { id: courseId }, select: { id: true, name: true } });
  if (!course) redirect(infoUrl("Product not found", true));

  let fileName: string;
  let mimeType: string;
  let buffer: Buffer;
  if (hasFile) {
    if (file.size > MAX_UPLOAD_BYTES) redirect(infoUrl("File is larger than 25 MB", true));
    fileName = file.name;
    mimeType = file.type || "application/octet-stream";
    buffer = Buffer.from(await file.arrayBuffer());
  } else {
    fileName = `${(title || "thong-tin-san-pham").replace(/[\\/:*?"<>|]+/g, "-")}.txt`;
    mimeType = "text/plain";
    buffer = Buffer.from(pasted, "utf8");
  }

  const filePath = await saveUpload(fileName, buffer, mimeType);
  const extractedText = hasFile ? await extractText(buffer, fileName, mimeType) : pasted;

  await db.document.create({
    data: {
      courseId,
      title: title || fileName,
      fileName,
      filePath,
      mimeType,
      extractedText,
      uploadedById: admin.id,
    },
  });

  revalidatePath("/admin/settings");
  revalidatePath("/courses");
  redirect(infoUrl(`Added product information to ${course.name}`));
}
