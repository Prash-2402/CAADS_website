/**
 * Returns `value` only if it is a path on this site, otherwise `fallback`.
 * Blocks open redirects such as "//evil.com", "/\evil.com" and "@evil.com".
 */
export function safeNextPath(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const base = "http://internal.invalid";
    const url = new URL(value, base);
    if (url.origin !== base || url.pathname.startsWith("//")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
