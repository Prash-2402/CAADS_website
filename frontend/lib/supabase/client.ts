"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

/**
 * Supabase client for use in Client Components.
 * Session cookies are httpOnly, so this client is always ANONYMOUS: it cannot
 * see who is signed in. Use a server action for anything that needs a user.
 * Safe to call on every render — createBrowserClient handles singleton internally.
 */
export function createClient() {
  return createBrowserClient<any>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
