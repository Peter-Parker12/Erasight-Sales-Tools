import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Secrets saved from the admin UI are encrypted with AES-256-GCM using a key derived
// from APP_SECRET (set in .env). Losing or changing APP_SECRET makes stored keys unreadable.
function key() {
  const secret = process.env.APP_SECRET;
  if (!secret) throw new Error("APP_SECRET must be set in .env before secrets can be stored");
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map((b) => b.toString("base64")).join(".");
}

export function decryptSecret(payload: string) {
  const [iv, tag, encrypted] = payload.split(".").map((part) => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
