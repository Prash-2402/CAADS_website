"use server";

import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";
import { sortPeriods } from "@/lib/periods";

async function checkStaffOrLeader() {
  const profile = await getProfile();
  if (!profile) {
    throw new Error("Unauthorized: Authentication required");
  }
  const isAuthorized =
    profile.is_staff || ["volunteer", "core_team", "admin"].includes(profile.role);
  if (!isAuthorized) {
    throw new Error("Unauthorized: Volunteer or Leader access required");
  }
  return profile;
}

export type UpdateAttendanceInput = {
  eventId: string;
  userId: string;
  status: "pending" | "approved" | "rejected";
  method: "qr_self" | "staff_scan" | "manual" | "self_claim";
  periodsPresent: string[];
  checkInTime?: string | null;
};

export async function updateAttendanceRecord(input: UpdateAttendanceInput) {
  try {
    const leader = await checkStaffOrLeader();
    const supabase = createClient();

    const checkInISO = input.checkInTime
      ? new Date(input.checkInTime).toISOString()
      : new Date().toISOString();

    const sortedPeriods = sortPeriods(input.periodsPresent);

    const { error: attError } = await supabase
      .from("attendance")
      .upsert(
        {
          event_id: input.eventId,
          user_id: input.userId,
          status: input.status,
          method: input.method,
          periods_present: sortedPeriods,
          check_in_time: checkInISO,
          scanned_by: leader.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "event_id,user_id" }
      );

    if (attError) {
      return { success: false, error: attError.message };
    }

    // Sync with yellow forms if approved
    if (input.status === "approved") {
      await supabase
        .from("yellow_forms")
        .upsert(
          {
            user_id: input.userId,
            event_id: input.eventId,
            periods: sortedPeriods,
            method: input.method,
            status: "approved",
            approved_by: leader.id,
          },
          { onConflict: "user_id,event_id" }
        );
    }

    revalidatePath(`/admin/events/${input.eventId}/attendance`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update attendance record" };
  }
}
