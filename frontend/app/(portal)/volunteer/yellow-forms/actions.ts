"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getAllPeriods, sortPeriods } from "@/lib/periods";

const PERIOD_KEYS = getAllPeriods().map((p) => p.key);

const YellowFormSchema = z.object({
  eventId: z.guid("Invalid event ID"),
  periods: z
    .array(z.string().refine((p) => PERIOD_KEYS.includes(p), "Invalid period"))
    .min(1, "Select at least one period"),
});

export type YellowFormState = {
  error?: string;
  success?: boolean;
  fieldErrors?: {
    eventId?: string[];
    periods?: string[];
  };
};

export async function requestYellowFormAction(
  _prevState: YellowFormState,
  formData: FormData
): Promise<YellowFormState> {
  const profile = await getProfile();

  if (!profile) {
    return { error: "You must be logged in." };
  }

  const raw = {
    eventId: formData.get("eventId"),
    periods: formData.getAll("periods"), // captures all checkboxes with name="periods"
  };

  const parsed = YellowFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  // Rate-limit: max 5 valid requests per 10 minutes per user. Checked after
  // validation so a forgotten checkbox does not use up an attempt.
  const rateCheck = await enforceRateLimit({
    action: "yellow_form_request",
    userId: profile.id,
    maxAttempts: 5,
    windowSeconds: 600,
  });
  if (!rateCheck.allowed) {
    return { error: rateCheck.message };
  }

  const supabase = createClient();

  // Only for events the user registered for, or worked at as a volunteer
  const [{ data: registration }, { data: assignment }] = await Promise.all([
    supabase
      .from("event_registrations")
      .select("id")
      .eq("event_id", parsed.data.eventId)
      .eq("user_id", profile.id)
      .maybeSingle(),
    supabase
      .from("volunteer_assignments")
      .select("id")
      .eq("event_id", parsed.data.eventId)
      .eq("user_id", profile.id)
      .in("status", ["accepted", "completed"])
      .maybeSingle(),
  ]);
  if (!registration && !assignment) {
    return { error: "You must be registered for or assigned to this event." };
  }

  // Status is ALWAYS forced to 'pending' server-side.
  const { error } = await supabase.from("yellow_forms").insert({
    user_id: profile.id,
    event_id: parsed.data.eventId,
    periods: sortPeriods(Array.from(new Set(parsed.data.periods))),
    method: "manual",
    status: "pending",
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "You have already requested a yellow form for this event." };
    }
    return { error: "Failed to request yellow form. Please try again later." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/volunteer/yellow-forms");
  revalidatePath(`/dashboard/events/${parsed.data.eventId}`);
  return { success: true };
}
