// "+84912345678" -> "+84 912 345 678". Anything unexpected is returned unchanged.
export function formatPhone(e164: string) {
  const m = /^\+84(\d{3})(\d{3})(\d+)$/.exec(e164);
  return m ? `+84 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

// Builds a URL with only the params that have a value.
export function withParams(base: string, params: Record<string, string | null | undefined>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) sp.set(key, value);
  }
  const query = sp.toString();
  return query ? `${base}?${query}` : base;
}
