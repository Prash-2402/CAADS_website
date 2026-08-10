import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, X, Clock } from "lucide-react";
import { approveAttendanceClaim, rejectAttendanceClaim } from "@/app/admin/scan/actions";
import { AttendanceTabsWrapper } from "./_components/attendance-tabs-wrapper";
import { ExportExcelModal } from "./_components/export-excel-modal";

export const metadata = {
  title: "Event Attendance - CAADS",
};

export default async function EventAttendancePage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createClient();

  // Fetch event details
  const { data: event } = await supabase
    .from("events")
    .select("id, title")
    .eq("id", params.id)
    .single();

  if (!event) {
    notFound();
  }

  // Fetch all profiles for manual entry dropdown
  const { data: allProfiles } = await supabase
    .from("profiles")
    .select("id, full_name, reg_no, role")
    .order("full_name");

  // Fetch all registrations for this event
  const { data: registrations } = await supabase
    .from("event_registrations")
    .select(`
      user_id,
      registered_at,
      profiles (
        full_name,
        reg_no,
        role
      )
    `)
    .eq("event_id", params.id);

  // Fetch all attendance logs for this event
  const { data: attendanceLogs, error: attendanceError } = await supabase
    .from("attendance")
    .select(`
      user_id, 
      method, 
      status, 
      check_in_time,
      periods_present,
      updated_at,
      profiles!attendance_user_id_fkey (
        full_name,
        reg_no,
        role
      )
    `)
    .eq("event_id", params.id);

  if (attendanceError) {
    console.error("Error fetching attendance logs:", attendanceError);
  }

  // Fetch volunteer duty assignments for this event
  const { data: volunteers } = await supabase
    .from("volunteer_assignments")
    .select(`
      user_id,
      role,
      expected_duration,
      status,
      profiles!volunteer_assignments_user_id_fkey (
        full_name,
        reg_no,
        role
      )
    `)
    .eq("event_id", params.id);

  // Combine registrations and attendance into a single list
  const userMap = new Map();

  registrations?.forEach((reg) => {
    userMap.set(reg.user_id, {
      userId: reg.user_id,
      profile: reg.profiles,
      att: null,
      isRegistered: true,
    });
  });

  attendanceLogs?.forEach((log) => {
    if (userMap.has(log.user_id)) {
      userMap.get(log.user_id).att = log;
    } else {
      userMap.set(log.user_id, {
        userId: log.user_id,
        profile: log.profiles,
        att: log,
        isRegistered: false,
      });
    }
  });

  const volunteerUserIds = new Set(volunteers?.map((v) => v.user_id) || []);

  // Exclude assigned volunteers so they only appear under Volunteer Duty Portal
  const studentAttendees = Array.from(userMap.values()).filter(
    (item) => !volunteerUserIds.has(item.userId) && item.profile?.role !== "volunteer"
  );

  // Proper server action wrappers that read userId from form data
  const doApprove = async (formData: FormData) => {
    "use server";
    const userId = formData.get("userId") as string;
    if (userId) await approveAttendanceClaim(params.id, userId);
  };

  const doReject = async (formData: FormData) => {
    "use server";
    const userId = formData.get("userId") as string;
    if (userId) await rejectAttendanceClaim(params.id, userId);
  };

  return (
    <div className="max-w-6xl space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/admin/events" className="text-muted hover:text-ivory transition-colors">
            <ArrowLeft size={24} />
          </Link>
          <div>
            <h1 className="font-display text-3xl font-bold text-ivory">Event Attendance</h1>
            <p className="font-body text-muted mt-1">Verify, approve, and manage check-ins for &quot;{event.title}&quot;.</p>
          </div>
        </div>

        {/* Excel Export Action Modal */}
        <div className="flex gap-3">
          <ExportExcelModal eventId={event.id} />
        </div>
      </div>

      {/* Render Dual Attendance Portals (Student Attendance & Volunteer Duty) */}
      <AttendanceTabsWrapper
        eventId={event.id}
        allAttendees={studentAttendees}
        allProfiles={(allProfiles ?? []).map((p) => ({
          id: p.id,
          full_name: p.full_name,
          reg_no: p.reg_no,
          role: p.role,
        }))}
        volunteers={volunteers ?? []}
        attendanceLogs={attendanceLogs ?? []}
        doApprove={doApprove}
        doReject={doReject}
      />
    </div>
  );
}
