import { createServiceRoleClient } from "@/lib/supabase/service";

type RateLimitConfig = {
  action: "event_registration" | "attendance_self_claim" | "yellow_form_request";
  userId: string;
  maxAttempts: number;
  windowSeconds: number;
};

const UNAVAILABLE = {
  allowed: false as const,
  message: "Something went wrong. Please try again in a moment.",
};

export async function enforceRateLimit({
  action,
  userId,
  maxAttempts,
  windowSeconds,
}: RateLimitConfig) {
  const serviceSupabase = createServiceRoleClient();
  // Every limited action needs a login, so limit per user. Including the IP
  // would let someone reset their limit by switching networks.
  const actorKey = userId;
  const windowStart = new Date(Date.now() - windowSeconds * 1000).toISOString();

  const { count, error: countError } = await serviceSupabase
    .from("rate_limit_events")
    .select("id", { count: "exact", head: true })
    .eq("action", action)
    .eq("actor_key", actorKey)
    .gte("created_at", windowStart);

  if (countError) {
    console.error("[RateLimit] check failed:", countError.message);
    return UNAVAILABLE;
  }

  if ((count ?? 0) >= maxAttempts) {
    return {
      allowed: false as const,
      message: "Too many requests. Please wait a few minutes and try again.",
    };
  }

  const { error: insertError } = await serviceSupabase.from("rate_limit_events").insert({
    action,
    actor_key: actorKey,
  });

  if (insertError) {
    console.error("[RateLimit] insert failed:", insertError.message);
    return UNAVAILABLE;
  }

  return { allowed: true as const };
}
