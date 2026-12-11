import { randomUUID } from "node:crypto";
import { keyOf, storage } from "./s3";

// Files live in the shared Garage service (Erasight-Taskboard/docker-compose.yml), in this app's own bucket (see .env.example).
// A stored "filePath" is an object key such as "documents/<uuid>/<file name>".

export async function saveUpload(fileName: string, buffer: Buffer, mimeType: string): Promise<string> {
  const key = keyOf("documents", randomUUID(), fileName);
  await storage().put(key, buffer, mimeType);
  return key;
}

export function readUpload(key: string): Promise<Buffer> {
  return storage().get(key);
}

export async function deleteUpload(key: string): Promise<void> {
  await storage().delete(key).catch(() => undefined);
}
