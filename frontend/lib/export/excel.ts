import ExcelJS from "exceljs";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { formatDateTimeIST } from "@/lib/datetime";
import { sortPeriods } from "@/lib/periods";

export type ExportScope = "full" | "students" | "volunteers";

type Column = { header: string; key: string; width: number };

const PAGE_SIZE = 1000;

/**
 * Supabase returns at most 1000 rows per request, without any warning, so read
 * page by page. Errors are thrown: an export must never look complete but be empty.
 */
async function fetchAll(
  page: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: { message: string } | null }>,
): Promise<any[]> {
  const rows: any[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

function createWorkbook() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CAADS Platform";
  workbook.created = new Date();
  return workbook;
}

function addSheet(workbook: ExcelJS.Workbook, name: string, columns: Column[], rows: Record<string, string>[]) {
  const sheet = workbook.addWorksheet(name);
  sheet.columns = columns;
  sheet.addRows(rows);
  sheet.getRow(1).font = { bold: true };
}

async function toBuffer(workbook: ExcelJS.Workbook): Promise<Buffer> {
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

const time = (iso?: string | null) => (iso ? formatDateTimeIST(iso) : "N/A");
const periodList = (periods?: string[] | null) => sortPeriods(periods).join(", ") || "None";
const person = (profile: any) => ({
  name: profile?.full_name || "N/A",
  regNo: profile?.reg_no || "N/A",
});

const METHOD_LABELS: Record<string, string> = {
  qr_self: "Self QR Scan",
  staff_scan: "Staff Scan",
  manual: "Manual Entry",
  self_claim: "Self Claim",
};

const PERSON_COLUMNS: Column[] = [
  { header: "Full Name", key: "name", width: 30 },
  { header: "Registration No", key: "regNo", width: 20 },
];

/**
 * Multi-sheet workbook for one event.
 * - full:       Registrations, Attendance, Yellow Forms, Volunteer Duty
 * - students:   the first three, without volunteers
 * - volunteers: Volunteer Duty, plus the volunteers' yellow forms
 *
 * attendance and yellow_forms each have two foreign keys to profiles, so the
 * joins must name the one to use or Supabase rejects the query as ambiguous.
 */
export async function buildEventMultiSheetExport(
  eventId: string,
  scope: ExportScope = "full",
): Promise<Buffer> {
  const supabase = createServiceRoleClient();

  const [registrations, attendance, yellowForms, assignments] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("event_registrations")
        .select("user_id, registered_at, profiles(full_name, reg_no, role)")
        .eq("event_id", eventId)
        .order("registered_at")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("attendance")
        .select(
          "user_id, method, status, check_in_time, periods_present, profiles!attendance_user_id_fkey(full_name, reg_no, role)",
        )
        .eq("event_id", eventId)
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("yellow_forms")
        .select("user_id, periods, status, created_at, profiles!yellow_forms_user_id_fkey(full_name, reg_no, role)")
        .eq("event_id", eventId)
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("volunteer_assignments")
        .select(
          "user_id, role, status, expected_duration, profiles!volunteer_assignments_user_id_fkey(full_name, reg_no)",
        )
        .eq("event_id", eventId)
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
  ]);

  // Same split as the attendance page: assigned to this event, or a volunteer by role
  const assignedIds = new Set(assignments.map((a) => a.user_id));
  const inScope = (row: any) => {
    if (scope === "full") return true;
    const isVolunteer = assignedIds.has(row.user_id) || row.profiles?.role === "volunteer";
    return scope === "volunteers" ? isVolunteer : !isVolunteer;
  };
  const attendanceByUser = new Map(attendance.map((a) => [a.user_id, a]));

  const workbook = createWorkbook();

  if (scope !== "volunteers") {
    addSheet(
      workbook,
      "Registrations",
      [
        ...PERSON_COLUMNS,
        { header: "Role", key: "role", width: 15 },
        { header: "Registered At (IST)", key: "registeredAt", width: 25 },
        { header: "Attendance", key: "attendance", width: 18 },
      ],
      registrations.filter(inScope).map((r) => ({
        ...person(r.profiles),
        role: r.profiles?.role?.replace("_", " ") || "N/A",
        registeredAt: time(r.registered_at),
        attendance: attendanceByUser.get(r.user_id)?.status ?? "not checked in",
      })),
    );

    addSheet(
      workbook,
      "Attendance",
      [
        ...PERSON_COLUMNS,
        { header: "Check-in Method", key: "method", width: 20 },
        { header: "Status", key: "status", width: 15 },
        { header: "Check-in Time (IST)", key: "checkedAt", width: 25 },
        { header: "Periods Present", key: "periods", width: 25 },
      ],
      attendance.filter(inScope).map((a) => ({
        ...person(a.profiles),
        method: METHOD_LABELS[a.method] ?? a.method,
        status: a.status,
        checkedAt: time(a.check_in_time),
        periods: periodList(a.periods_present),
      })),
    );
  }

  if (scope !== "students") {
    addSheet(
      workbook,
      "Volunteer Duty",
      [
        ...PERSON_COLUMNS,
        { header: "Duty Role", key: "role", width: 20 },
        { header: "Expected Duration", key: "duration", width: 20 },
        { header: "Assignment Status", key: "status", width: 18 },
        { header: "Duty Attendance", key: "attendance", width: 18 },
        { header: "Check-in Time (IST)", key: "checkedAt", width: 25 },
        { header: "Periods Present", key: "periods", width: 25 },
      ],
      assignments.map((v) => {
        const record = attendanceByUser.get(v.user_id);
        return {
          ...person(v.profiles),
          role: v.role || "N/A",
          duration: v.expected_duration || "N/A",
          status: v.status,
          attendance: record?.status ?? "not checked in",
          checkedAt: time(record?.check_in_time),
          periods: periodList(record?.periods_present),
        };
      }),
    );
  }

  addSheet(
    workbook,
    "Yellow Forms",
    [
      ...PERSON_COLUMNS,
      { header: "Periods Missed", key: "periods", width: 25 },
      { header: "Status", key: "status", width: 15 },
      { header: "Requested At (IST)", key: "createdAt", width: 25 },
    ],
    yellowForms.filter(inScope).map((yf) => ({
      ...person(yf.profiles),
      periods: periodList(yf.periods),
      status: yf.status,
      createdAt: time(yf.created_at),
    })),
  );

  return toBuffer(workbook);
}

/** Single-sheet workbook of all yellow form requests. */
export async function buildYellowFormsExport(): Promise<Buffer> {
  const supabase = createServiceRoleClient();
  const rows = await fetchAll((from, to) =>
    supabase
      .from("yellow_forms")
      .select("periods, status, created_at, events(title), profiles!yellow_forms_user_id_fkey(full_name, reg_no)")
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );

  const workbook = createWorkbook();
  addSheet(
    workbook,
    "Yellow Forms",
    [
      ...PERSON_COLUMNS,
      { header: "Event Title", key: "eventTitle", width: 30 },
      { header: "Periods Missed", key: "periods", width: 25 },
      { header: "Status", key: "status", width: 15 },
      { header: "Requested At (IST)", key: "createdAt", width: 25 },
    ],
    rows.map((r) => ({
      ...person(r.profiles),
      eventTitle: r.events?.title || "N/A",
      periods: periodList(r.periods),
      status: r.status,
      createdAt: time(r.created_at),
    })),
  );
  return toBuffer(workbook);
}

/** Single-sheet workbook of one meeting's attendance. */
export async function buildMeetingAttendanceExport(meetingId: string): Promise<Buffer> {
  const supabase = createServiceRoleClient();
  const rows = await fetchAll((from, to) =>
    supabase
      .from("meeting_attendance")
      .select("status, profiles(full_name, reg_no)")
      .eq("meeting_id", meetingId)
      .order("created_at")
      .order("id")
      .range(from, to),
  );

  const workbook = createWorkbook();
  addSheet(
    workbook,
    "Meeting Attendance",
    [...PERSON_COLUMNS, { header: "Status", key: "status", width: 15 }],
    rows.map((a) => ({
      ...person(a.profiles),
      status: a.status === "approved" ? "Present" : a.status === "rejected" ? "Absent" : a.status,
    })),
  );
  return toBuffer(workbook);
}
