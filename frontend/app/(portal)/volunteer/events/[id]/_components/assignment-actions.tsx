"use client";

import { useTransition } from "react";
import { updateAssignmentStatusAction, releaseVolunteerAssignmentAction } from "../../../actions";
import { CheckCircle2, XCircle, LogOut, Loader2 } from "lucide-react";

export function AssignmentActions({ 
  eventId, 
  currentStatus,
  eventDate,
}: { 
  eventId: string; 
  currentStatus: "invited" | "accepted" | "declined" | "completed";
  eventDate?: string | null; // "YYYY-MM-DD" — complete button locked until this date
}) {
  // useTransition integrates with Next.js RSC — the revalidatePath in the server action
  // automatically refreshes the page data without a separate router.refresh() call.
  const [isPending, startTransition] = useTransition();

  // Today in IST as "YYYY-MM-DD" for comparison
  const todayIST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const canMarkDone = !eventDate || todayIST >= eventDate;
  const [error, setError] = [
    null as string | null,
    (_: string | null) => {},
  ];

  // We manage error state separately since useTransition doesn't expose it
  // Use a ref-based pattern so we can update error without causing loops
  function handleAction(status: "accepted" | "declined") {
    startTransition(async () => {
      const result = await updateAssignmentStatusAction(eventId, status);
      if (result.error) {
        // Inline error — show via DOM mutation (minimal, avoids extra re-render)
        const el = document.getElementById(`assignment-error-${eventId}`);
        if (el) el.textContent = result.error;
      } else {
        const el = document.getElementById(`assignment-error-${eventId}`);
        if (el) el.textContent = "";
      }
    });
  }

  function handleRelease() {
    if (!confirm("Are you sure you want to complete and release your volunteer duty for this event?")) {
      return;
    }
    startTransition(async () => {
      const result = await releaseVolunteerAssignmentAction(eventId);
      if (result.error) {
        const el = document.getElementById(`assignment-error-${eventId}`);
        if (el) el.textContent = result.error;
      }
    });
  }

  if (currentStatus === "completed") {
    return (
      <div className="bg-gold/10 border border-gold/40 p-5 rounded-xl space-y-2">
        <div className="flex items-center gap-2 text-gold font-display font-bold text-base">
          <CheckCircle2 size={20} />
          Duty Completed &amp; Released
        </div>
        <p className="font-body text-xs text-muted">
          Your volunteer duty for this event has been marked as completed. Thank you for your service!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p
        id={`assignment-error-${eventId}`}
        className="text-red-400 text-sm bg-red-950/40 border border-red-800 p-3 rounded-lg hidden [&:not(:empty)]:block"
      />

      {currentStatus === "invited" ? (
        <div className="flex flex-col sm:flex-row gap-4">
          <button
            onClick={() => handleAction("accepted")}
            disabled={isPending}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30 transition-colors font-semibold disabled:opacity-50"
          >
            {isPending ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
            {isPending ? "Updating..." : "Accept Assignment"}
          </button>
          
          <button
            onClick={() => handleAction("declined")}
            disabled={isPending}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors font-semibold disabled:opacity-50"
          >
            {isPending ? <Loader2 size={18} className="animate-spin" /> : <XCircle size={18} />}
            {isPending ? "Updating..." : "Decline"}
          </button>
        </div>
      ) : (
        <div className="bg-bg p-5 rounded-xl border border-border-gold/30 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-body text-sm text-muted">
                Status: <strong className={currentStatus === "accepted" ? "text-green-400" : "text-red-400"}>{currentStatus.toUpperCase()}</strong>
              </p>
            </div>
            
            {currentStatus === "accepted" && canMarkDone && (
              <button
                onClick={handleRelease}
                disabled={isPending}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gold/10 text-gold border border-gold/40 hover:bg-gold hover:text-bg transition-all text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                {isPending ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
                {isPending ? "Releasing..." : "Free / Complete Duty (Work Done)"}
              </button>
            )}
            {currentStatus === "accepted" && !canMarkDone && eventDate && (
              <span className="text-xs text-muted/60 italic">
                Available from {new Date(eventDate + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </span>
            )}
          </div>

          <div className="pt-2 border-t border-border-gold/20">
            <button
              onClick={() => handleAction(currentStatus === "accepted" ? "declined" : "accepted")}
              disabled={isPending}
              className="text-xs font-semibold text-ivory/70 hover:text-gold transition-colors underline underline-offset-4 disabled:opacity-50"
            >
              {isPending ? "Updating..." : `Change my response to ${currentStatus === "accepted" ? "Decline" : "Accept"}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
