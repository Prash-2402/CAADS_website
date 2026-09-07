import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import type { UserRole } from "@/types/database";

/**
 * Config — only christuniversity.in is needed here. The subdomain check in
 * isAllowedEmail() automatically covers all course subdomains, e.g.:
 *   name.name@bca.christuniversity.in
 *   name.name@mca.christuniversity.in
 *   name.name@res.christuniversity.in
 */
export const ALLOWED_EMAIL_DOMAINS: string[] = [
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN ?? "christuniversity.in",
];

/**
 * Returns true if the email belongs to christuniversity.in or any of its
 * course subdomains (e.g. @bca.christuniversity.in, @mca.christuniversity.in).
 * Enforced server-side on every signup — never trust client input alone.
 * Format: name.name@course.christuniversity.in
 */
export function isAllowedEmail(email: string): boolean {
  const lower = email.toLowerCase().trim();
  return ALLOWED_EMAIL_DOMAINS.some(
    (domain) =>
      lower.endsWith(`@${domain}`) ||
      lower.endsWith(`.${domain}`)
  );
}

/**
 * Helper to extract a 7 or 8-digit USN / Register Number from a student email address
 * (e.g., 2402001@christuniversity.in -> 2402001, john.2130002@science.christuniversity.in -> 2130002)
 */
export function extractRegNoFromEmail(email: string): string | null {
  const match = email.match(/\b\d{7,8}\b/);
  return match ? match[0] : null;
}

/**
 * Returns the authenticated user's profile row, or null if not logged in.
 * Uses getUser() which validates the JWT with the Supabase Auth server.
 * This is called once per request; actions reuse the returned profile
 * instead of making additional auth calls.
 */
export async function getProfile() {
  try {
    const cookieStore = cookies();
    const allCookies = cookieStore.getAll();
    const hasAuthCookie = allCookies.some(
      (c) => c.name.startsWith("sb-") || c.name.includes("auth-token")
    );

    if (!hasAuthCookie) {
      return null;
    }

    const supabase = createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (profile as any) ?? null;
  } catch (err: any) {
    if (err?.digest === "DYNAMIC_SERVER_USAGE" || err?.message?.includes("DYNAMIC_SERVER_USAGE")) {
      throw err;
    }
    console.error("[Auth] getProfile error:", err);
    return null;
  }
}

/**
 * Returns the current user's role from the DB.
 * Returns null if not authenticated.
 */
export async function getRole(): Promise<UserRole | null> {
  const profile = await getProfile();
  return profile?.role ?? null;
}

/**
 * Asserts the current user has one of the required roles.
 * Throws an error (caught by Next.js notFound/redirect patterns) if not.
 *
 * Usage in a server component or route handler:
 *   await requireRole(["core_team", "admin"])
 */
export async function requireRole(allowed: UserRole[]): Promise<void> {
  const role = await getRole();
  if (!role || !allowed.includes(role)) {
    throw new Error("UNAUTHORIZED");
  }
}

/**
 * Returns true if the current user is a leader (core_team or admin).
 */
export async function isLeader(): Promise<boolean> {
  const role = await getRole();
  return role === "core_team" || role === "admin";
}

/**
 * Returns true if the current user is an admin.
 */
export async function isAdmin(): Promise<boolean> {
  const role = await getRole();
  return role === "admin";
}
