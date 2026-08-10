import { NextResponse } from "next/server";
import { getRole } from "@/lib/supabase/auth";
import { buildEventMultiSheetExport, buildYellowFormsExport, buildMeetingAttendanceExport } from "@/lib/export/excel";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    // Gate to leaders only
    const role = await getRole();
    if (role !== "core_team" && role !== "admin") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const eventId = searchParams.get("event_id");
    const meetingId = searchParams.get("meeting_id");
    const type = searchParams.get("type");
    const scope = (searchParams.get("scope") || "full") as "full" | "students" | "volunteers";

    let buffer: Buffer;
    let filename = "export.xlsx";

    if (eventId) {
      buffer = await buildEventMultiSheetExport(eventId, scope);
      filename = `event-${eventId}-${scope}-export.xlsx`;
    } else if (meetingId) {
      buffer = await buildMeetingAttendanceExport(meetingId);
      filename = `meeting-${meetingId}-attendance.xlsx`;
    } else if (type === "yellow_forms") {
      buffer = await buildYellowFormsExport();
      filename = "yellow-forms-export.xlsx";
    } else {
      return new NextResponse("Invalid export request parameters.", { status: 400 });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err: any) {
    console.error("Excel Export API Failed:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
