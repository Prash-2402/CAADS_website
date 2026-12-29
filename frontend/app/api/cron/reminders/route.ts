import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { getUserEmail, sendEventReminderEmail } from "@/lib/mail";
import { format, parseISO } from "date-fns";
import { todayIST } from "@/lib/datetime";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Vercel Cron Job — Runs daily to send event reminders 24h before an event starts.
 * Schedule: 0 9 * * * (Every day at 9:00 AM UTC, 2:30 PM IST)
 */
export async function GET(req: Request) {
  try {
    // Enforce CRON_SECRET on every invocation — Vercel sends it automatically.
    // Without this, anyone can trigger mass email sends by hitting the URL.
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.get("authorization");
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createServiceClient(supabaseUrl, supabaseServiceKey);

    // Find events happening tomorrow
    const tomorrowStr = todayIST(1);
    
    const { data: events, error: eventsErr } = await supabase
      .from("events")
      .select("id, title, date")
      .eq("date", tomorrowStr);

    if (eventsErr) throw new Error(eventsErr.message);

    let remindersSent = 0;
    let remindersFailed = 0;

    for (const event of events || []) {
      // Find all registered users for this event
      const { data: regs } = await supabase
        .from("event_registrations")
        .select("user_id")
        .eq("event_id", event.id);

      for (const reg of regs || []) {
        const email = await getUserEmail(reg.user_id);
        if (email) {
          const sent = await sendEventReminderEmail(email, event.title, format(parseISO(event.date), "PPP"));
          if (sent) remindersSent++;
          else remindersFailed++;
        }
      }
    }

    return NextResponse.json({
      success: true,
      eventsChecked: events?.length || 0,
      remindersSent,
      remindersFailed,
    });
  } catch (err: any) {
    console.error("Cron Reminder Job failed:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
