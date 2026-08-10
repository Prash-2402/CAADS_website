"use client";

import { useState } from "react";
import { Check, X, Shield, Clock, Award, UserCheck, AlertCircle } from "lucide-react";
import { EditAttendanceModal } from "./edit-attendance-modal";
import { sortPeriods } from "@/lib/periods";
import Link from "next/link";

interface VolunteerAttendanceTableProps {
  eventId: string;
  volunteers: any[];
  attendanceMap: Map<string, any>;
  doApprove: (formData: FormData) => Promise<void>;
  doReject: (formData: FormData) => Promise<void>;
}

export function VolunteerAttendanceTable({
  eventId,
  volunteers,
  attendanceMap,
  doApprove,
  doReject,
}: VolunteerAttendanceTableProps) {
  const [search, setSearch] = useState("");

  const filteredVolunteers = volunteers.filter((v) => {
    const name = v.profiles?.full_name?.toLowerCase() || "";
    const regNo = v.profiles?.reg_no?.toLowerCase() || "";
    const role = v.role?.toLowerCase() || "";
    const query = search.toLowerCase();
    return name.includes(query) || regNo.includes(query) || role.includes(query);
  });

  return (
    <div className="space-y-6">
      {/* Top Banner / Call to Action */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-bg-secondary border border-border-gold/30 rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-gold/10 text-gold border border-gold/30">
            <Award size={24} />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-ivory">
              Volunteer Duty Attendance &amp; Duty Leave
            </h3>
            <p className="font-body text-xs text-muted">
              Manage event volunteer duty check-ins, duty roles, and duty yellow forms.
            </p>
          </div>
        </div>

        <Link
          href={`/admin/events/${eventId}/volunteers`}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold text-bg font-bold text-xs hover:bg-gold-bright transition-colors shrink-0"
        >
          <UserCheck size={16} />
          Manage Assigned Volunteers
        </Link>
      </div>

      {/* Volunteer Table */}
      <div className="bg-bg-secondary border border-border-gold rounded-2xl p-6 md:p-8 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-ivory">
            Event Volunteer Duty List ({filteredVolunteers.length})
          </h3>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search volunteer or duty role..."
            className="bg-bg border border-border-gold/30 rounded-xl px-4 py-2 text-xs text-ivory placeholder-muted focus:border-gold outline-none w-64 font-body"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-gold/30 text-muted font-display text-xs uppercase tracking-wider">
                <th className="pb-4 font-semibold">Volunteer Name</th>
                <th className="pb-4 font-semibold">Reg No / USN</th>
                <th className="pb-4 font-semibold">Duty Role</th>
                <th className="pb-4 font-semibold">Expected Duration</th>
                <th className="pb-4 font-semibold">Duty Status</th>
                <th className="pb-4 font-semibold">Periods Present</th>
                <th className="pb-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-gold/20 font-body text-sm text-ivory">
              {filteredVolunteers.map((vol) => {
                const profile = vol.profiles;
                if (!profile) return null;

                const att = attendanceMap.get(vol.user_id);
                const periods = sortPeriods(att?.periods_present);

                return (
                  <tr key={vol.user_id} className="hover:bg-bg/40 transition-colors">
                    <td className="py-4 font-semibold flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-gold shrink-0" />
                      {profile.full_name}
                    </td>
                    <td className="py-4 text-muted font-mono">{profile.reg_no || "N/A"}</td>
                    <td className="py-4 font-semibold text-gold">
                      {vol.role || "Event Volunteer"}
                    </td>
                    <td className="py-4 text-muted text-xs">
                      {vol.expected_duration ? `${vol.expected_duration} hrs` : "Full Event"}
                    </td>
                    <td className="py-4">
                      {att ? (
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border ${
                          att.status === "approved" ? "bg-green-500/10 text-green-400 border-green-500/20" :
                          att.status === "rejected" ? "bg-red-500/10 text-red-400 border-red-500/20" :
                          "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"
                        }`}>
                          {att.status === "approved" ? "Duty Checked In" : att.status}
                        </span>
                      ) : (
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border ${
                          vol.status === "accepted" ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
                          vol.status === "declined" ? "bg-red-500/10 text-red-400 border-red-500/20" :
                          "bg-zinc-500/10 text-zinc-400 border-zinc-500/20"
                        }`}>
                          Assignment {vol.status || "invited"}
                        </span>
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
                    <td className="py-4 text-right">
                      <div className="flex justify-end items-center gap-2">
                        {att?.status === "pending" && (
                          <>
                            <form action={doApprove}>
                              <input type="hidden" name="userId" value={vol.user_id} />
                              <button
                                type="submit"
                                className="p-2 text-green-400 hover:bg-green-400/10 rounded-lg transition-colors border border-green-500/20"
                                title="Approve volunteer duty"
                              >
                                <Check size={16} />
                              </button>
                            </form>
                            <form action={doReject}>
                              <input type="hidden" name="userId" value={vol.user_id} />
                              <button
                                type="submit"
                                className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-colors border border-red-500/20"
                                title="Reject duty claim"
                              >
                                <X size={16} />
                              </button>
                            </form>
                          </>
                        )}
                        <EditAttendanceModal
                          eventId={eventId}
                          userId={vol.user_id}
                          userName={profile.full_name}
                          userRegNo={profile.reg_no}
                          userRole={`Volunteer (${vol.role || "Duty"})`}
                          currentAttendance={att}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredVolunteers.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted">
                    No volunteers assigned to this event yet. Use &quot;Manage Assigned Volunteers&quot; to assign volunteers.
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
