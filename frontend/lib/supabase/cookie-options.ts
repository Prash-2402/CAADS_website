/**
 * Session cookies are httpOnly so page scripts can never read the tokens.
 * @supabase/ssr leaves httpOnly off by default. "Secure" follows the app URL so
 * that http://localhost still works.
 */
export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
};
