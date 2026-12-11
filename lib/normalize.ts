/**
 * Vietnamese phone normalization.
 * Accepts "0338 363 418", "+84 338 363 418", "84338363418", "338363418".
 * Returns the E.164 form for our DB and the national number (no leading 0)
 * that Twenty stores in phones.primaryPhoneNumber.
 */
export function normalizeVnPhone(input: string): { e164: string; national: string } | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("84")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^\d{9,10}$/.test(digits)) return null;
  return { e164: `+84${digits}`, national: digits };
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
