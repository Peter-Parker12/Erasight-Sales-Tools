"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { extractText } from "@/lib/extract";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function toneUrl(text: string, isError = false) {
  return `/admin/settings?${isError ? "error" : "message"}=${encodeURIComponent(text)}`;
}

// A file holds many conversations, separated by a line of three or more dashes ("---").
export async function uploadToneSamples(formData: FormData) {
  const admin = await requireAdmin();
  const file = formData.get("file");
  const courseId = String(formData.get("courseId") ?? "") || null;

  if (!(file instanceof File) || file.size === 0) redirect(toneUrl("Choose a file to upload", true));
  if (file.size > MAX_UPLOAD_BYTES) redirect(toneUrl("File is larger than 25 MB", true));

  const buffer = Buffer.from(await file.arrayBuffer());
  const isPlainText = /\.(txt|md|csv|json)$/i.test(file.name) || file.type.startsWith("text/");
  const text = isPlainText ? buffer.toString("utf8") : await extractText(buffer, file.name, file.type);

  const blocks = text
    .split(/\n\s*-{3,}\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  if (blocks.length === 0) redirect(toneUrl("No conversations found in this file", true));

  await db.toneSample.createMany({
    data: blocks.map((body) => ({
      courseId,
      title: body.split("\n")[0].slice(0, 80),
      body,
      sourceFile: file.name,
      uploadedById: admin.id,
    })),
  });

  revalidatePath("/admin/settings");
  redirect(toneUrl(`Added ${blocks.length} example conversation(s) from ${file.name}`));
}

// Removes every example that came from one uploaded file for one product.
export async function deleteToneSamples(sourceFile: string, courseId: string | null) {
  await requireAdmin();
  await db.toneSample.deleteMany({ where: { sourceFile, courseId } });
  revalidatePath("/admin/settings");
  redirect(toneUrl(`Removed examples from ${sourceFile}`));
}
