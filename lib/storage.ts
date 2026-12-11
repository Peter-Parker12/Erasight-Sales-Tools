import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(process.cwd(), "uploads");

export async function saveUpload(fileName: string, buffer: Buffer): Promise<string> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const safe = fileName.replace(/[^\w.\-]+/g, "_");
  const filePath = path.join(UPLOAD_DIR, `${randomUUID()}-${safe}`);
  await writeFile(filePath, buffer);
  return filePath;
}

export function readUpload(filePath: string) {
  return readFile(filePath);
}

export async function deleteUpload(filePath: string) {
  await unlink(filePath).catch(() => undefined);
}
