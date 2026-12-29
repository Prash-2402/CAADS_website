import { createServiceRoleClient } from "@/lib/supabase/service";
import { computePeriodsFromISO, sortPeriods } from "@/lib/periods";

/**
 * Server-only attendance helpers. They use the service role, so callers MUST
 * authenticate and authorise the user first.
 */

type AttendanceMethod = "qr_self" | "self_claim" | "staff_scan" | "manual";

type CheckInResult =
  | { success: true; periods: string[] }
  | { success: false; error: string };

/**
 * Create a pending yellow form, or add periods to one that is still pending.
 * A form a leader has already approved or rejected is never changed.
 */
export async function syncPendingYellowForm(
  eventId: string,
  userId: string,
  periods: string[],
  attendanceMethod: AttendanceMethod,
) {
  if (periods.length === 0) return;
  const supabase = createServiceRoleClient();

  const { data: existing, error: readError } = await supabase
    .from("yellow_forms")
    .select("id, status, periods")
    .eq("event_id", eventId)
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) {
    console.error("[Attendance] yellow form lookup failed:", readError.message);
    return;
  }

  const { error } = !existing
    ? await supabase.from("yellow_forms").insert({
        event_id: eventId,
        user_id: userId,
        periods: sortPeriods(periods),
        method: toYellowFormMethod(attendanceMethod),
        status: "pending",
      })
    : existing.status === "pending"
      ? await supabase
          .from("yellow_forms")
          .update({
            periods: sortPeriods(Array.from(new Set([...(existing.periods ?? []), ...periods]))),
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id)
          .eq("status", "pending")
      : { error: null };

  if (error) console.error("[Attendance] yellow form sync failed:", error.message);
}

/** The yellow_form_method enum only knows 'qr' and 'manual'. */
export function toYellowFormMethod(method: AttendanceMethod): "qr" | "manual" {
  return method === "qr_self" || method === "staff_scan" ? "qr" : "manual";
}

/**
 * Record a verified QR check-in. Scanning twice keeps the first check-in time,
 * and a record that a leader rejected cannot be overturned by scanning again.
 */
export async function recordCheckIn(
  eventId: string,
  userId: string,
  method: "qr_self" | "staff_scan",
  scannedBy: string | null,
): Promise<CheckInResult> {
  const supabase = createServiceRoleClient();

  const { data: existing, error: readError } = await supabase
    .from("attendance")
    .select("status, periods_present")
    .eq("event_id", eventId)
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) return { success: false, error: "Could not check existing attendance." };
  if (existing?.status === "approved") {
    return { success: true, periods: existing.periods_present ?? [] };
  }
  if (existing?.status === "rejected") {
    return {
      success: false,
      error: "This attendance was rejected by a leader. Please contact the core team.",
    };
  }

  const now = new Date().toISOString();
  const periods = computePeriodsFromISO(now);
  const { error } = await supabase.from("attendance").upsert(
    {
      event_id: eventId,
      user_id: userId,
      method,
      status: "approved",
      scanned_by: scannedBy,
      check_in_time: now,
      periods_present: periods,
      updated_at: now,
    },
    { onConflict: "event_id,user_id" },
  );

  if (error) {
    console.error("[Attendance] check-in failed:", error.message);
    return { success: false, error: "Failed to record attendance." };
  }

  await syncPendingYellowForm(eventId, userId, periods, method);
  return { success: true, periods };
}

/** Verify an event's QR secret and check the given signed-in user in. */
export async function checkInWithEventQr(
  eventId: string,
  qrSecret: string,
  userId: string,
): Promise<CheckInResult> {
  const { data: event } = await createServiceRoleClient()
    .from("events")
    .select("id, qr_secret")
    .eq("id", eventId)
    .maybeSingle();

  if (!event) return { success: false, error: "Event not found" };
  if (!event.qr_secret || event.qr_secret !== qrSecret) {
    return { success: false, error: "This QR code is invalid or has expired." };
  }
  return recordCheckIn(eventId, userId, "qr_self", null);
}
