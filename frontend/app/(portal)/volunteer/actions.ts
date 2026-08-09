"use server";

import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";

export async function updateAssignmentStatusAction(
  eventId: string,
  status: "accepted" | "declined"
) {
  const profile = await getProfile();

  if (!profile || !["volunteer", "core_team", "admin"].includes(profile.role)) {
    return { error: "Unauthorized" };
  }

  const supabase = createClient();

  const { error } = await supabase
    .from("volunteer_assignments")
    .update({ status })
    .eq("event_id", eventId)
    .eq("user_id", profile.id);

  if (error) {
    return { error: "Failed to update assignment status." };
  }

  revalidatePath("/volunteer");
  revalidatePath(`/volunteer/events/${eventId}`);
  return { success: true };
}

export async function releaseVolunteerAssignmentAction(eventId: string) {
  const profile = await getProfile();

  if (!profile || !["volunteer", "core_team", "admin"].includes(profile.role)) {
    return { error: "Unauthorized" };
  }

  const supabase = createClient();

  const { error: updateErr } = await supabase
    .from("volunteer_assignments")
    .update({ status: "completed" as any })
    .eq("event_id", eventId)
    .eq("user_id", profile.id);

  if (updateErr) {
    const { error: deleteErr } = await supabase
      .from("volunteer_assignments")
      .delete()
      .eq("event_id", eventId)
      .eq("user_id", profile.id);

    if (deleteErr) {
      return { error: deleteErr.message || "Failed to release volunteer duty." };
    }
  }

  revalidatePath("/volunteer");
  revalidatePath(`/volunteer/events/${eventId}`);
  revalidatePath(`/admin/events/${eventId}/volunteers`);
  return { success: true };
}

/**
 * Update a general duty (no event_id) assignment status by assignment row id.
 * Verifies the row belongs to the current user before updating.
 */
export async function updateGeneralAssignmentStatusAction(
  assignmentId: string,
  status: "accepted" | "declined"
) {
  const profile = await getProfile();

  if (!profile || !["volunteer", "core_team", "admin"].includes(profile.role)) {
    return { error: "Unauthorized" };
  }

  const supabase = createClient();

  const { error } = await supabase
    .from("volunteer_assignments")
    .update({ status })
    .eq("id", assignmentId)
    .eq("user_id", profile.id); // RLS: can only update own rows

  if (error) {
    return { error: "Failed to update assignment status." };
  }

  revalidatePath("/volunteer");
  revalidatePath("/admin/volunteers");
  return { success: true };
}

/**
 * Mark a general duty assignment as completed by assignment row id.
 */
export async function releaseGeneralAssignmentAction(assignmentId: string) {
  const profile = await getProfile();

  if (!profile || !["volunteer", "core_team", "admin"].includes(profile.role)) {
    return { error: "Unauthorized" };
  }

  const supabase = createClient();

  const { error } = await supabase
    .from("volunteer_assignments")
    .update({ status: "completed" as any })
    .eq("id", assignmentId)
    .eq("user_id", profile.id);

  if (error) {
    return { error: error.message || "Failed to release duty." };
  }

  revalidatePath("/volunteer");
  revalidatePath("/admin/volunteers");
  return { success: true };
}
