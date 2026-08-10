"use client";

import { useState } from "react";
import { Users, Award } from "lucide-react";
import { StudentAttendanceTable } from "./student-attendance-table";
import { VolunteerAttendanceTable } from "./volunteer-attendance-table";

interface AttendanceTabsWrapperProps {
  eventId: string;
  allAttendees: any[];
  allProfiles: any[];
  volunteers: any[];
  attendanceLogs: any[];
  doApprove: (formData: FormData) => Promise<void>;
  doReject: (formData: FormData) => Promise<void>;
}

export function AttendanceTabsWrapper({
  eventId,
  allAttendees,
  allProfiles,
  volunteers,
  attendanceLogs,
  doApprove,
  doReject,
}: AttendanceTabsWrapperProps) {
  const [activeTab, setActiveTab] = useState<"students" | "volunteers">("students");

  // Create attendance lookup map for volunteers
  const attendanceMap = new Map<string, any>();
  attendanceLogs?.forEach((log) => {
    attendanceMap.set(log.user_id, log);
  });

  const studentCount = allAttendees.length;
  const volunteerCount = volunteers.length;

  return (
    <div className="space-y-6">
      {/* Top Dual Portal Tabs */}
      <div className="flex border-b border-border-gold/30 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("students")}
          className={`pb-4 px-2 font-display text-lg font-bold transition-all flex items-center gap-2 border-b-2 ${
            activeTab === "students"
              ? "border-gold text-gold"
              : "border-transparent text-muted hover:text-ivory"
          }`}
        >
          <Users size={20} />
          <span>Student Attendance Portal</span>
          <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-mono bg-gold/10 text-gold border border-gold/30">
            {studentCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("volunteers")}
          className={`pb-4 px-2 font-display text-lg font-bold transition-all flex items-center gap-2 border-b-2 ${
            activeTab === "volunteers"
              ? "border-gold text-gold"
              : "border-transparent text-muted hover:text-ivory"
          }`}
        >
          <Award size={20} />
          <span>Volunteer Duty Portal</span>
          <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-mono bg-gold/10 text-gold border border-gold/30">
            {volunteerCount}
          </span>
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === "students" ? (
        <StudentAttendanceTable
          eventId={eventId}
          allAttendees={allAttendees}
          allProfiles={allProfiles}
          doApprove={doApprove}
          doReject={doReject}
        />
      ) : (
        <VolunteerAttendanceTable
          eventId={eventId}
          volunteers={volunteers}
          attendanceMap={attendanceMap}
          doApprove={doApprove}
          doReject={doReject}
        />
      )}
    </div>
  );
}
