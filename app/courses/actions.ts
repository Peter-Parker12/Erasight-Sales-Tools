"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { extractText } from "@/lib/extract";
import { deleteUpload, saveUpload } from "@/lib/storage";
import { syncCourses } from "@/lib/twenty";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export async function syncCoursesFromTwenty() {
  await requireAdmin();
  let count: number;
  try {
    count = await syncCourses();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync failed";
    redirect(`/courses?error=${encodeURIComponent(message)}`);
  }
  revalidatePath("/courses");
  redirect(`/courses?synced=${count}`);
}

export async function uploadDocument(courseId: string, formData: FormData) {
  const user = await requireAdmin();
  const file = formData.get("file");
  const title = String(formData.get("title") ?? "").trim();

  if (!(file instanceof File) || file.size === 0) {
    redirect(`/courses/${courseId}?error=${encodeURIComponent("Choose a file to upload")}`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    redirect(`/courses/${courseId}?error=${encodeURIComponent("File is larger than 25 MB")}`);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const filePath = await saveUpload(file.name, buffer, file.type || "application/octet-stream");
  const extractedText = await extractText(buffer, file.name, file.type);

  await db.document.create({
    data: {
      courseId,
      title: title || file.name,
      fileName: file.name,
      filePath,
      mimeType: file.type || "application/octet-stream",
      extractedText,
      uploadedById: user.id,
    },
  });
  revalidatePath(`/courses/${courseId}`);
}

export async function deleteDocument(courseId: string, documentId: string) {
  await requireAdmin();
  const doc = await db.document.findUnique({ where: { id: documentId } });
  if (doc) {
    await db.document.delete({ where: { id: documentId } });
    await deleteUpload(doc.filePath);
  }
  revalidatePath(`/courses/${courseId}`);
}

export async function createScenario(courseId: string, formData: FormData) {
  const user = await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title) redirect(`/courses/${courseId}?error=${encodeURIComponent("Scenario needs a title")}`);

  await db.scenario.create({ data: { courseId, title, body, createdById: user.id } });
  revalidatePath(`/courses/${courseId}`);
}

export async function updateScenario(courseId: string, scenarioId: string, formData: FormData) {
  await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title) redirect(`/courses/${courseId}?error=${encodeURIComponent("Scenario needs a title")}`);

  await db.scenario.update({ where: { id: scenarioId }, data: { title, body } });
  revalidatePath(`/courses/${courseId}`);
}

export async function deleteScenario(courseId: string, scenarioId: string) {
  await requireAdmin();
  await db.scenario.delete({ where: { id: scenarioId } });
  revalidatePath(`/courses/${courseId}`);
}
