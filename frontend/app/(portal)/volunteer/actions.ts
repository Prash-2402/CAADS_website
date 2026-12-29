"use server";

import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";
import { todayIST } from "@/lib/datetime";
import { z } from "zod";

// Server actions are public endpoints: TypeScript types are not checked at runtime
const responseSchema = z.object({
  id: z.guid(),
  status: z.enum(["accepted", "declined"]),
});

export async function updateAssignmentStatusAction(
  eventId: string,
  status: "accepted" | "declined"
) {
  const profile = await getProfile();

  if (!profile || !["volunteer", "core_team", "admin"].includes(profile.role)) {
    return { error: "Unauthorized" };
  }

  const supabase = createClient();

  if (!responseSchema.safeParse({ id: eventId, status }).success) {
    return { error: "Invalid request." };
  }

  const { error } = await supabase
    .from("volunteer_assignments")
    .update({ status })
    .eq("event_id", eventId)
    .eq("user_id", profile.id)
    .neq("status", "completed");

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

  const { data: assignment } = await supabase
    .from("volunteer_assignments")
    .select("status, events(date)")
    .eq("event_id", eventId)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!assignment) return { error: "Assignment not found." };
  if (assignment.status !== "accepted") {
    return { error: "Only an accepted assignment can be completed." };
  }
  const eventDate = (assignment.events as unknown as { date: string } | null)?.date;
  if (eventDate && todayIST() < eventDate) {
    return { error: "Cannot mark duty as done before the event date." };
  }

  const { error: updateErr } = await supabase
    .from("volunteer_assignments")
    .update({ status: "completed" })
    .eq("event_id", eventId)
    .eq("user_id", profile.id);

  if (updateErr) {
    return { error: "Failed to complete volunteer duty." };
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

  if (!responseSchema.safeParse({ id: assignmentId, status }).success) {
    return { error: "Invalid request." };
  }

  const { error } = await supabase
    .from("volunteer_assignments")
    .update({ status })
    .eq("id", assignmentId)
    .neq("status", "completed")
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
 * Server-side guard: rejects if today (IST) is before the assignment_date.
 */
export async function releaseGeneralAssignmentAction(assignmentId: string) {
  const profile = await getProfile();

  if (!profile || !["volunteer", "core_team", "admin"].includes(profile.role)) {
    return { error: "Unauthorized" };
  }

  const supabase = createClient();

  // Fetch assignment to check date and ownership
  const { data: assignment } = await supabase
    .from("volunteer_assignments")
    .select("id, status, assignment_date, user_id")
    .eq("id", assignmentId)
    .eq("user_id", profile.id)
    .single();

  if (!assignment) {
    return { error: "Assignment not found." };
  }

  if (assignment.status !== "accepted") {
    return { error: "Only an accepted assignment can be completed." };
  }

  // Date guard: cannot mark done before the assignment date
  if (assignment.assignment_date) {
    if (todayIST() < assignment.assignment_date) {
      return { error: "Cannot mark duty as done before the assignment date." };
    }
  }

  const { error } = await supabase
    .from("volunteer_assignments")
    .update({ status: "completed" })
    .eq("id", assignmentId)
    .eq("user_id", profile.id);

  if (error) {
    return { error: error.message || "Failed to release duty." };
  }

  revalidatePath("/volunteer");
  revalidatePath("/admin/volunteers");
  return { success: true };
}
