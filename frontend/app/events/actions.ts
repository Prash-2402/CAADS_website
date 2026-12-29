"use server";

import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isPastDate } from "@/lib/datetime";
import { z } from "zod";

export type ActionState = {
  error?: string;
  success?: boolean;
};

export async function registerForEventAction(
  eventId: string,
  _prevState: ActionState,
  _formData: FormData
): Promise<ActionState> {
  const profile = await getProfile();

  if (!profile) {
    return { error: "You must be logged in to register." };
  }

  if (!z.guid().safeParse(eventId).success) {
    return { error: "Event not found or not open for registration." };
  }

  // Rate-limit: max 5 event registrations per 10 minutes per user/IP
  const rateCheck = await enforceRateLimit({
    action: "event_registration",
    userId: profile.id,
    maxAttempts: 5,
    windowSeconds: 600,
  });
  if (!rateCheck.allowed) {
    return { error: rateCheck.message };
  }

  const supabase = createClient();

  // Check if event exists and is public
  const { data: event, error: eventError } = await supabase
    .from("events_public")
    .select("id, title, date")
    .eq("id", eventId)
    .single();

  if (eventError || !event) {
    return { error: "Event not found or not open for registration." };
  }

  if (isPastDate(event.date)) {
    return { error: "This event has ended, so registration is closed." };
  }

  // Insert registration
  const { error } = await supabase
    .from("event_registrations")
    .insert({
      event_id: eventId,
      user_id: profile.id,
    });

  if (error) {
    // Check for unique constraint violation (user already registered)
    if (error.code === "23505") {
      return { error: "You are already registered for this event." };
    }
    return { error: "Failed to register. Please try again." };
  }

  // Send registration confirmation email
  try {
    const { getUserEmail, sendRegistrationConfirmEmail } = await import("@/lib/mail");
    const email = await getUserEmail(profile.id);
    if (email) {
      await sendRegistrationConfirmEmail(email, event.title);
    }
  } catch (err) {
    console.error("Failed to send confirmation email", err);
  }

  revalidatePath(`/events/${eventId}`);
  return { success: true };
}
