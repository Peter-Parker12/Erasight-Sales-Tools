// Select fields on Twenty's `leads` object. The values below are exactly what
// Twenty stores, so they must not be renamed. Only the display labels are
// placeholders for now; replace the right-hand side with readable names later.

export const SOURCE_OPTIONS = ["FB", "IG", "ZALO", "TIKTOK", "YT", "GOOGLE", "EMAIL"] as const;
export const CHANNEL_OPTIONS = ["FACEBOOK", "ZALO", "WHATSAPP", "WEBSITE", "REFERRAL", "OTHER"] as const;
export const LEAD_TYPE_OPTIONS = [
  "EVENT_REGISTRATION",
  "COURSE_REGISTRATION",
  "MATERIAL_DOWNLOAD",
  "OTHERS",
] as const;

// TODO(user): readable labels. Until these are filled in, the raw value is shown.
export const SOURCE_LABELS: Record<string, string> = {
  FB: "FB",
  IG: "IG",
  ZALO: "ZALO",
  TIKTOK: "TIKTOK",
  YT: "YT",
  GOOGLE: "GOOGLE",
  EMAIL: "EMAIL",
};

export const CHANNEL_LABELS: Record<string, string> = {
  FACEBOOK: "FACEBOOK",
  ZALO: "ZALO",
  WHATSAPP: "WHATSAPP",
  WEBSITE: "WEBSITE",
  REFERRAL: "REFERRAL",
  OTHER: "OTHER",
};

export const LEAD_TYPE_LABELS: Record<string, string> = {
  EVENT_REGISTRATION: "EVENT_REGISTRATION",
  COURSE_REGISTRATION: "COURSE_REGISTRATION",
  MATERIAL_DOWNLOAD: "MATERIAL_DOWNLOAD",
  OTHERS: "OTHERS",
};

export function labelOf(labels: Record<string, string>, value: string | null | undefined) {
  if (!value) return "—";
  return labels[value] ?? value;
}
