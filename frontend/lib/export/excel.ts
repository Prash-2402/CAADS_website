import ExcelJS from "exceljs";
import { createClient as createServiceClient } from "@supabase/supabase-js";

function getServiceRoleSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createServiceClient(supabaseUrl, supabaseServiceKey);
}

/**
 * Builds a multi-sheet Excel workbook for a specific event containing:
 * - Registrations (Sheet 1)
 * - Attendance logs (Sheet 2)
 * - Yellow forms (Sheet 3)
 * Optimized to run all queries concurrently in a single parallel batch with foreign joins.
 */
export async function buildEventMultiSheetExport(
  eventId: string,
  scope: "full" | "students" | "volunteers" = "full"
): Promise<Buffer> {
  const supabase = getServiceRoleSupabase();

  // Execute all 4 queries concurrently in parallel with joined profiles to avoid sequential roundtrips
  const [eventRes, regRes, attRes, yfRes] = await Promise.all([
    supabase.from("events").select("title").eq("id", eventId).single(),
    supabase
      .from("event_registrations")
      .select("user_id, registered_at, profiles(full_name, reg_no, role)")
      .eq("event_id", eventId),
    supabase
      .from("attendance")
      .select("user_id, method, status, updated_at, created_at, profiles(full_name, reg_no)")
      .eq("event_id", eventId),
    supabase
      .from("yellow_forms")
      .select("user_id, periods, status, created_at, profiles(full_name, reg_no)")
      .eq("event_id", eventId),
  ]);

  const eventTitle = eventRes.data?.title || "Event";
  console.log("[Excel] Building parallel export for event:", eventTitle, "id:", eventId);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CAADS Platform";
  workbook.created = new Date();

  // ── 1. Sheet: Registrations ──────────────────────────────────────────────
  const regSheet = workbook.addWorksheet("Registrations");
  regSheet.columns = [
    { header: "Full Name", key: "name", width: 30 },
    { header: "Registration No", key: "regNo", width: 20 },
    { header: "Role", key: "role", width: 15 },
    { header: "Registered At", key: "registeredAt", width: 25 },
  ];

  const regRows = regRes.data || [];
  regRows.forEach((r: any) => {
    const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
    regSheet.addRow({
      name: prof?.full_name || "N/A",
      regNo: prof?.reg_no || "N/A",
      role: prof?.role || "N/A",
      registeredAt: r.registered_at ? new Date(r.registered_at).toLocaleString() : "N/A",
    });
  });
  regSheet.getRow(1).font = { bold: true };

  // ── 2. Sheet: Attendance ─────────────────────────────────────────────────
  const attSheet = workbook.addWorksheet("Attendance");
  attSheet.columns = [
    { header: "Full Name", key: "name", width: 30 },
    { header: "Registration No", key: "regNo", width: 20 },
    { header: "Check-in Method", key: "method", width: 20 },
    { header: "Status", key: "status", width: 15 },
    { header: "Checked At", key: "checkedAt", width: 25 },
  ];

  const attendanceRows = attRes.data || [];
  attendanceRows.forEach((a: any) => {
    const prof = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
    const timestamp = a.updated_at || a.created_at;
    attSheet.addRow({
      name: prof?.full_name || "N/A",
      regNo: prof?.reg_no || "N/A",
      method: a.method,
      status: a.status,
      checkedAt: timestamp ? new Date(timestamp).toLocaleString() : "N/A",
    });
  });
  attSheet.getRow(1).font = { bold: true };

  // ── 3. Sheet: Yellow Forms ───────────────────────────────────────────────
  const yfSheet = workbook.addWorksheet("Yellow Forms");
  yfSheet.columns = [
    { header: "Full Name", key: "name", width: 30 },
    { header: "Registration No", key: "regNo", width: 20 },
    { header: "Periods Missed", key: "periods", width: 25 },
    { header: "Status", key: "status", width: 15 },
    { header: "Requested At", key: "createdAt", width: 25 },
  ];

  const yfRows = yfRes.data || [];
  yfRows.forEach((yf: any) => {
    const prof = Array.isArray(yf.profiles) ? yf.profiles[0] : yf.profiles;
    yfSheet.addRow({
      name: prof?.full_name || "N/A",
      regNo: prof?.reg_no || "N/A",
      periods: Array.isArray(yf.periods) ? yf.periods.join(", ") : String(yf.periods || ""),
      status: yf.status,
      createdAt: yf.created_at ? new Date(yf.created_at).toLocaleString() : "N/A",
    });
  });
  yfSheet.getRow(1).font = { bold: true };

  // Write workbook as Buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Builds a single-sheet Excel workbook of all Yellow Form requests.
 */
export async function buildYellowFormsExport(): Promise<Buffer> {
  const supabase = getServiceRoleSupabase();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CAADS Platform";

  const sheet = workbook.addWorksheet("Yellow Forms");
  sheet.columns = [
    { header: "Student Name", key: "name", width: 30 },
    { header: "Registration No", key: "regNo", width: 20 },
    { header: "Event Title", key: "eventTitle", width: 30 },
    { header: "Periods Missed", key: "periods", width: 25 },
    { header: "Status", key: "status", width: 15 },
    { header: "Requested At", key: "createdAt", width: 25 },
  ];

  const { data: rows } = await supabase
    .from("yellow_forms")
    .select("periods, status, created_at, events(title), profiles(full_name, reg_no)")
    .order("created_at", { ascending: false });

  if (rows && rows.length > 0) {
    rows.forEach((r: any) => {
      const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      const ev = Array.isArray(r.events) ? r.events[0] : r.events;
      sheet.addRow({
        name: prof?.full_name || "N/A",
        regNo: prof?.reg_no || "N/A",
        eventTitle: ev?.title || "N/A",
        periods: Array.isArray(r.periods) ? r.periods.join(", ") : String(r.periods || ""),
        status: r.status,
        createdAt: r.created_at ? new Date(r.created_at).toLocaleString() : "N/A",
      });
    });
  }

  sheet.getRow(1).font = { bold: true };
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Builds a single-sheet Excel workbook of Meeting Attendance.
 */
export async function buildMeetingAttendanceExport(meetingId: string): Promise<Buffer> {
  const supabase = getServiceRoleSupabase();

  const [meetingRes, attRes] = await Promise.all([
    supabase.from("meetings").select("title, date").eq("id", meetingId).single(),
    supabase
      .from("meeting_attendance")
      .select("status, profiles(full_name, reg_no)")
      .eq("meeting_id", meetingId),
  ]);

  const meetingTitle = meetingRes.data?.title || "Meeting";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CAADS Platform";

  const sheet = workbook.addWorksheet("Meeting Attendance");
  sheet.columns = [
    { header: "Member Name", key: "name", width: 30 },
    { header: "Registration No", key: "regNo", width: 20 },
    { header: "Status", key: "status", width: 15 },
  ];

  const rows = attRes.data || [];
  rows.forEach((a: any) => {
    const prof = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
    sheet.addRow({
      name: prof?.full_name || "N/A",
      regNo: prof?.reg_no || "N/A",
      status: a.status,
    });
  });

  sheet.getRow(1).font = { bold: true };
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
