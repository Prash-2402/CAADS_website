"use client";

import { useState } from "react";
import { Check, X, Clock, Search, Filter } from "lucide-react";
import { approveAttendanceClaim, rejectAttendanceClaim } from "@/app/admin/scan/actions";
import { ManualAttendanceForm } from "./manual-attendance-form";
import { RemoveAttendanceButton } from "./remove-attendance-button";
import { EditAttendanceModal } from "./edit-attendance-modal";
import { StaffBadgeScannerModal } from "./staff-badge-scanner-modal";
import { sortPeriods } from "@/lib/periods";

interface StudentAttendanceTableProps {
  eventId: string;
  allAttendees: any[];
  allProfiles: any[];
  doApprove: (formData: FormData) => Promise<void>;
  doReject: (formData: FormData) => Promise<void>;
}

export function StudentAttendanceTable({
  eventId,
  allAttendees,
  allProfiles,
  doApprove,
  doReject,
}: StudentAttendanceTableProps) {
  const [filterMethod, setFilterMethod] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredAttendees = allAttendees.filter((item) => {
    const nameMatch =
      item.profile?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.profile?.reg_no?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!nameMatch) return false;

    if (filterMethod === "all") return true;
    if (filterMethod === "qr_self") return item.att?.method === "qr_self";
    if (filterMethod === "staff_scan") return item.att?.method === "staff_scan";
    if (filterMethod === "manual") return item.att?.method === "manual";
    if (filterMethod === "approved") return item.att?.status === "approved";
    if (filterMethod === "pending") return item.att?.status === "pending";

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Attendance Entry Actions: Staff QR Badge Scanning & Full Manual Entry */}
      <div className="flex flex-wrap items-center gap-3">
        <StaffBadgeScannerModal eventId={eventId} />
        <ManualAttendanceForm eventId={eventId} profiles={allProfiles} />
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-bg-secondary border border-border-gold/30 rounded-xl p-4">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student name or USN..."
            className="w-full bg-bg border border-border-gold/30 rounded-xl pl-9 pr-4 py-2 text-xs text-ivory placeholder-muted focus:border-gold outline-none font-body"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5 items-center w-full sm:w-auto">
          <Filter size={14} className="text-gold mr-1" />
          {[
            { id: "all", label: "All Students" },
            { id: "qr_self", label: "Unified QR" },
            { id: "staff_scan", label: "Staff Scan" },
            { id: "approved", label: "Approved" },
            { id: "pending", label: "Pending" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMethod(f.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                filterMethod === f.id
                  ? "bg-gold text-bg shadow-xs font-bold"
                  : "bg-bg text-muted border border-border-gold/30 hover:border-gold"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-bg-secondary border border-border-gold rounded-2xl p-6 md:p-8">
        <h3 className="font-display text-lg font-bold text-ivory mb-4">
          Student Attendance Records ({filteredAttendees.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-gold/30 text-muted font-display text-xs uppercase tracking-wider">
                <th className="pb-4 font-semibold">Student Name</th>
                <th className="pb-4 font-semibold">Reg No / USN</th>
                <th className="pb-4 font-semibold">Check-In Method</th>
                <th className="pb-4 font-semibold">Time</th>
                <th className="pb-4 font-semibold">Periods</th>
                <th className="pb-4 font-semibold">Status</th>
                <th className="pb-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-gold/20 font-body text-sm text-ivory">
              {filteredAttendees.map((attendee) => {
                const { userId, profile, att } = attendee;
                if (!profile) return null;

                const checkInDate = att?.check_in_time ? new Date(att.check_in_time) : null;
                const checkInFormatted = checkInDate
                  ? checkInDate.toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Asia/Kolkata",
                    })
                  : null;

                const periods = sortPeriods(att?.periods_present);

                return (
                  <tr key={userId} className="hover:bg-bg/40 transition-colors">
                    <td className="py-4 font-semibold">{profile.full_name}</td>
                    <td className="py-4 text-muted font-mono">{profile.reg_no || "N/A"}</td>
                    <td className="py-4 text-muted font-mono text-xs">
                      {att ? (
                        att.method === "qr_self" ? (
                          <span className="px-2 py-0.5 rounded bg-gold/15 text-gold border border-gold/30 font-semibold">
                            Unified QR
                          </span>
                        ) : att.method === "staff_scan" ? (
                          <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                            Staff Scan
                          </span>
                        ) : att.method === "manual" ? (
                          <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
                            Manual Entry
                          </span>
                        ) : (
                          "Self Claim"
                        )
                      ) : (
                        <span className="text-zinc-500 italic">Not Checked In</span>
                      )}
                    </td>
                    <td className="py-4 text-muted text-xs">
                      {checkInFormatted ? (
                        <span className="flex items-center gap-1 text-green-400 font-mono">
                          <Clock size={12} />
                          {checkInFormatted}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-4">
                      {periods.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {periods.map((p) => (
                            <span key={p} className="px-2 py-0.5 rounded text-[10px] font-bold bg-gold/20 text-gold border border-gold/30">
                              {p}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted text-xs">—</span>
                      )}
                    </td>
                    <td className="py-4">
                      {att ? (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                          att.status === "approved" ? "bg-green-500/10 text-green-400 border-green-500/20" :
                          att.status === "rejected" ? "bg-red-500/10 text-red-400 border-red-500/20" :
                          "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"
                        }`}>
                          {att.status}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 text-xs font-semibold">
                          Absent
                        </span>
                      )}
                    </td>
                    <td className="py-4 text-right">
                      <div className="flex justify-end items-center gap-2">
                        {att?.status === "pending" && (
                          <>
                            <form action={doApprove}>
                              <input type="hidden" name="userId" value={userId} />
                              <button
                                type="submit"
                                className="p-2 text-green-400 hover:bg-green-400/10 rounded-lg transition-colors border border-green-500/20"
                                title="Approve check-in"
                              >
                                <Check size={16} />
                              </button>
                            </form>
                            <form action={doReject}>
                              <input type="hidden" name="userId" value={userId} />
                              <button
                                type="submit"
                                className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-colors border border-red-500/20"
                                title="Reject claim"
                              >
                                <X size={16} />
                              </button>
                            </form>
                          </>
                        )}
                        <EditAttendanceModal
                          eventId={eventId}
                          userId={userId}
                          userName={profile.full_name}
                          userRegNo={profile.reg_no}
                          userRole={profile.role}
                          currentAttendance={att}
                        />
                        {att && (
                          <RemoveAttendanceButton
                            eventId={eventId}
                            userId={userId}
                            name={profile.full_name}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredAttendees.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted">
                    No student attendance records matching your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
