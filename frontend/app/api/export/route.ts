import { NextResponse } from "next/server";
import { z } from "zod";
import { getRole } from "@/lib/supabase/auth";
import { buildEventMultiSheetExport, buildYellowFormsExport, buildMeetingAttendanceExport } from "@/lib/export/excel";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const paramsSchema = z.object({
  event_id: z.guid().nullable(),
  meeting_id: z.guid().nullable(),
  type: z.enum(["yellow_forms"]).nullable(),
  scope: z.enum(["full", "students", "volunteers"]),
});

export async function GET(req: Request) {
  try {
    // Gate to leaders only
    const role = await getRole();
    if (role !== "core_team" && role !== "admin") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const parsed = paramsSchema.safeParse({
      event_id: searchParams.get("event_id"),
      meeting_id: searchParams.get("meeting_id"),
      type: searchParams.get("type"),
      scope: searchParams.get("scope") || "full",
    });
    if (!parsed.success) {
      return new NextResponse("Invalid export request parameters.", { status: 400 });
    }
    const { event_id: eventId, meeting_id: meetingId, type, scope } = parsed.data;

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
    return NextResponse.json({ success: false, error: "The export failed. Please try again." }, { status: 500 });
  }
}
