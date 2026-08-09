"use client";

import { useTransition } from "react";
import { updateGeneralAssignmentStatusAction, releaseGeneralAssignmentAction } from "../../../actions";
import { CheckCircle2, XCircle, LogOut, Loader2 } from "lucide-react";

export function GeneralAssignmentActions({
  assignmentId,
  currentStatus,
  assignmentDate,
}: {
  assignmentId: string;
  currentStatus: "invited" | "accepted" | "declined" | "completed";
  assignmentDate?: string | null; // "YYYY-MM-DD" — Mark Done only available on/after this date
}) {
  const [isPending, startTransition] = useTransition();

  // Today in IST as "YYYY-MM-DD" for comparison
  const todayIST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const canMarkDone = !assignmentDate || todayIST >= assignmentDate;

  function handleAction(status: "accepted" | "declined") {
    startTransition(async () => {
      const result = await updateGeneralAssignmentStatusAction(assignmentId, status);
      if (result.error) {
        const el = document.getElementById(`gen-assignment-error-${assignmentId}`);
        if (el) el.textContent = result.error;
      } else {
        const el = document.getElementById(`gen-assignment-error-${assignmentId}`);
        if (el) el.textContent = "";
      }
    });
  }

  function handleRelease() {
    if (!confirm("Mark this general duty as completed?")) return;
    startTransition(async () => {
      const result = await releaseGeneralAssignmentAction(assignmentId);
      if (result.error) {
        const el = document.getElementById(`gen-assignment-error-${assignmentId}`);
        if (el) el.textContent = result.error;
      }
    });
  }

  if (currentStatus === "completed") {
    return (
      <div className="flex items-center gap-1.5 text-gold text-xs font-semibold">
        <CheckCircle2 size={14} />
        Completed
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p
        id={`gen-assignment-error-${assignmentId}`}
        className="text-red-400 text-xs hidden [&:not(:empty)]:block"
      />

      {currentStatus === "invited" ? (
        <div className="flex gap-2">
          <button
            onClick={() => handleAction("accepted")}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30 transition-colors text-xs font-semibold disabled:opacity-50"
          >
            {isPending ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
            {isPending ? "Updating..." : "Accept"}
          </button>
          <button
            onClick={() => handleAction("declined")}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors text-xs font-semibold disabled:opacity-50"
          >
            {isPending ? <Loader2 size={12} className="animate-spin" /> : <XCircle size={12} />}
            {isPending ? "Updating..." : "Decline"}
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          {currentStatus === "accepted" && canMarkDone && (
            <button
              onClick={handleRelease}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold/10 text-gold border border-gold/30 hover:bg-gold hover:text-bg transition-all text-xs font-semibold disabled:opacity-50"
            >
              {isPending ? <Loader2 size={12} className="animate-spin" /> : <LogOut size={12} />}
              {isPending ? "Releasing..." : "Mark Done"}
            </button>
          )}
          {currentStatus === "accepted" && !canMarkDone && assignmentDate && (
            <span className="text-xs text-muted/60 italic">
              Available from {new Date(assignmentDate + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
            </span>
          )}
          <button
            onClick={() => handleAction(currentStatus === "accepted" ? "declined" : "accepted")}
            disabled={isPending}
            className="text-xs text-ivory/60 hover:text-gold underline underline-offset-2 transition-colors disabled:opacity-50"
          >
            {currentStatus === "accepted" ? "Change to Decline" : "Change to Accept"}
          </button>
        </div>
      )}
    </div>
  );
}
