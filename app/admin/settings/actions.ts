"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { SETTING, setSetting } from "@/lib/settings";
import { testTwentyConnection } from "@/lib/twenty";

function settingsUrl(text: string, isError = false) {
  return `/admin/settings?${isError ? "error" : "message"}=${encodeURIComponent(text)}`;
}

export async function saveTwentySettings(formData: FormData) {
  await requireAdmin();
  const baseUrl = String(formData.get("baseUrl") ?? "").trim().replace(/\/$/, "");
  const apiKey = String(formData.get("apiKey") ?? "").trim();

  if (!/^https?:\/\/[^\s]+$/.test(baseUrl)) {
    redirect(settingsUrl("Base URL must start with http:// or https://", true));
  }
  if (apiKey && !process.env.APP_SECRET) {
    redirect(settingsUrl("Set APP_SECRET in .env before saving an API key", true));
  }

  await setSetting(SETTING.TWENTY_BASE_URL, baseUrl);
  // A blank key field keeps the current key.
  if (apiKey) await setSetting(SETTING.TWENTY_API_KEY, apiKey, true);

  revalidatePath("/admin/settings");
  redirect(settingsUrl("Saved"));
}

export async function testTwentySettings() {
  await requireAdmin();
  const result = await testTwentyConnection();
  redirect(result.ok ? settingsUrl("Connected to Twenty") : settingsUrl(`Connection failed: ${result.error}`, true));
}
