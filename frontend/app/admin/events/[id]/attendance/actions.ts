"use server";

import { getProfile } from "@/lib/supabase/auth";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { revalidatePath } from "next/cache";
import { sortPeriods } from "@/lib/periods";
import { toYellowFormMethod } from "@/lib/attendance";
import { fromISTInputValue } from "@/lib/datetime";
import { z } from "zod";

// Approving attendance and yellow forms is a leader-only decision.
async function checkLeader() {
  const profile = await getProfile();
  if (!profile || !["core_team", "admin"].includes(profile.role)) {
    throw new Error("Unauthorized: Leader access required");
  }
  return profile;
}

const updateSchema = z.object({
  eventId: z.guid(),
  userId: z.guid(),
  status: z.enum(["pending", "approved", "rejected"]),
  method: z.enum(["qr_self", "staff_scan", "manual", "self_claim"]),
  periodsPresent: z.array(z.string().regex(/^P\d{1,2}$/, "Periods must look like P1, P2, ...")).max(20),
  /** "YYYY-MM-DDTHH:mm" in IST */
  checkInTime: z.string().nullish(),
});

export type UpdateAttendanceInput = z.infer<typeof updateSchema>;

export async function updateAttendanceRecord(rawInput: UpdateAttendanceInput) {
  try {
    const leader = await checkLeader();
    const input = updateSchema.parse(rawInput);
    const supabase = createServiceRoleClient();

    const now = new Date().toISOString();
    const checkInISO = input.checkInTime ? fromISTInputValue(input.checkInTime) : now;
    const sortedPeriods = sortPeriods(input.periodsPresent);

    const { error: attError } = await supabase.from("attendance").upsert(
      {
        event_id: input.eventId,
        user_id: input.userId,
        status: input.status,
        method: input.method,
        periods_present: sortedPeriods,
        check_in_time: checkInISO,
        scanned_by: leader.id,
        updated_at: now,
      },
      { onConflict: "event_id,user_id" },
    );

    if (attError) {
      return { success: false, error: attError.message };
    }

    // Sync with yellow forms if approved
    if (input.status === "approved" && sortedPeriods.length > 0) {
      const { error: yfError } = await supabase.from("yellow_forms").upsert(
        {
          user_id: input.userId,
          event_id: input.eventId,
          periods: sortedPeriods,
          method: toYellowFormMethod(input.method),
          status: "approved",
          approved_by: leader.id,
          updated_at: now,
        },
        { onConflict: "user_id,event_id" },
      );
      if (yfError) {
        return { success: false, error: `Attendance saved, but the yellow form failed: ${yfError.message}` };
      }
    }

    revalidatePath(`/admin/events/${input.eventId}/attendance`);
    return { success: true };
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0].message };
    }
    return { success: false, error: err.message || "Failed to update attendance record" };
  }
}
