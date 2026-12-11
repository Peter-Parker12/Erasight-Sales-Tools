import { db } from "./db";
import { decryptSecret, encryptSecret } from "./secrets";

export const SETTING = {
  TWENTY_BASE_URL: "twenty.baseUrl",
  TWENTY_API_KEY: "twenty.apiKey",
} as const;

export async function getSetting(key: string) {
  const row = await db.appSetting.findUnique({ where: { key } });
  if (!row) return null;
  return row.secret ? decryptSecret(row.value) : row.value;
}

export async function setSetting(key: string, value: string, secret = false) {
  const stored = secret ? encryptSecret(value) : value;
  await db.appSetting.upsert({
    where: { key },
    create: { key, value: stored, secret },
    update: { value: stored, secret },
  });
}

/** Admin-saved values win. Falls back to .env so existing setups keep working. */
export async function getTwentyConfig() {
  const baseUrl = ((await getSetting(SETTING.TWENTY_BASE_URL)) ?? process.env.TWENTY_BASE_URL ?? "").replace(/\/$/, "");
  const apiKey = (await getSetting(SETTING.TWENTY_API_KEY)) ?? process.env.TWENTY_API_KEY ?? "";
  return { baseUrl, apiKey };
}
