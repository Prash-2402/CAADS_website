import { getProfile } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Calendar, Clock, MapPin, ChevronRight, ClipboardCheck } from "lucide-react";
import { AssignmentActions } from "./events/[id]/_components/assignment-actions";
import { GeneralAssignmentActions } from "./events/[id]/_components/general-assignment-actions";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Volunteer Portal",
};

const STATUS_CLASSES: Record<string, string> = {
  invited:   "bg-yellow-500/10 text-yellow-400 border-yellow-500/20 animate-pulse",
  accepted:  "bg-green-500/10  text-green-400  border-green-500/20",
  completed: "bg-gold/10       text-gold        border-gold/30",
  declined:  "bg-red-500/10   text-red-400    border-red-500/20",
};

export default async function VolunteerPortalPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  // Gate check — only volunteers and above
  if (!["volunteer", "core_team", "admin"].includes(profile.role)) {
    redirect("/dashboard");
  }

  const supabase = createClient();

  const { data: assignments } = await supabase
    .from("volunteer_assignments")
    .select(`
      id,
      role,
      status,
      event_id,
      assignment_date,
      purpose,
      expected_duration,
      events (
        id,
        title,
        date,
        time,
        venue
      )
    `)
    .eq("user_id", profile.id)
    .order("assignment_date", { ascending: false, nullsFirst: false });

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="font-display text-3xl font-bold text-ivory">Volunteer Portal</h1>
        <p className="font-body text-muted mt-1">Your event assignments and general duties.</p>
      </div>

      <div className="bg-bg-secondary border border-border-gold rounded-2xl p-6 md:p-8 shadow-gold">
        <h2 className="font-display text-xl font-bold text-ivory mb-6 flex items-center gap-2">
          <ClipboardCheck className="text-gold" size={24} />
          My Assignments
        </h2>

        <div className="space-y-4">
          {assignments?.map((assignment) => {
            const event = (assignment.events as unknown) as {
              id: string;
              title: string;
              date: string;
              time: string | null;
              venue: string | null;
            } | null;

            // Resolve display date: prefer assignment_date, fallback to event date
            const displayDateStr =
              assignment.assignment_date ??
              event?.date ??
              null;

            const displayDate = displayDateStr ? parseISO(displayDateStr) : null;

            // Title: event title or "General Duty" for date-based
            const title = event?.title ?? "General Duty";

            // "View details" link only makes sense for event-specific assignments
            const detailHref = event ? `/volunteer/events/${event.id}` : null;

            return (
              <div
                key={assignment.id}
                className="flex flex-col gap-4 p-5 rounded-xl border border-border-gold/30 bg-bg hover:border-gold/50 transition-colors"
              >
                {/* Top row: title + status + detail link */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3 mb-1 flex-wrap">
                      <h3 className="font-display font-semibold text-ivory text-lg truncate max-w-sm">
                        {title}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider border ${
                          STATUS_CLASSES[assignment.status] ?? "bg-muted/10 text-muted border-muted/20"
                        }`}
                      >
                        {assignment.status === "invited" ? "New Invite" : assignment.status}
                      </span>

                      {/* General duty badge */}
                      {!event && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-gold/10 text-gold border border-gold/20 font-semibold">
                          General Duty
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted mt-2">
                      {displayDate && (
                        <span className="flex items-center gap-1.5">
                          <Calendar size={14} className="text-gold/70" />
                          {format(displayDate, "MMM d, yyyy")}
                        </span>
                      )}
                      {event?.venue && (
                        <span className="flex items-center gap-1.5">
                          <MapPin size={14} className="text-gold/70" />
                          {event.venue}
                        </span>
                      )}
                      {event?.time && (
                        <span className="flex items-center gap-1.5">
                          <Clock size={14} className="text-gold/70" />
                          {event.time.substring(0, 5)}
                        </span>
                      )}
                      {assignment.role && (
                        <span className="flex items-center gap-1.5 font-medium text-ivory/80">
                          Role: {assignment.role}
                        </span>
                      )}
                      {assignment.expected_duration && assignment.expected_duration !== "TBD" && (
                        <span className="text-xs text-muted/70">
                          {assignment.expected_duration}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Detail arrow — only for event-specific assignments */}
                  {detailHref && (
                    <Link
                      href={detailHref}
                      className="inline-flex items-center justify-center p-2 rounded-lg bg-gold/10 text-gold hover:bg-gold hover:text-bg transition-colors flex-shrink-0 mt-1"
                      aria-label="View Details"
                    >
                      <ChevronRight size={20} />
                    </Link>
                  )}
                </div>

                {/* Action buttons row — always visible */}
                {event ? (
                  // Event-based: reuse existing AssignmentActions component
                  <AssignmentActions
                    eventId={event.id}
                    currentStatus={assignment.status as any}
                    eventDate={event.date}
                  />
                ) : (
                  // General duty: use id-based component
                  <GeneralAssignmentActions
                    assignmentId={assignment.id}
                    currentStatus={assignment.status as any}
                    assignmentDate={assignment.assignment_date ?? null}
                  />
                )}
              </div>
            );
          })}

          {(!assignments || assignments.length === 0) && (
            <div className="py-12 text-center border border-dashed border-border-gold rounded-xl">
              <ClipboardCheck size={36} className="text-muted/40 mx-auto mb-3" />
              <p className="text-muted font-body">You have no volunteer assignments yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
