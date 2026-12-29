import { isLeader } from "@/lib/supabase/auth";
import { createServiceRoleClient } from "@/lib/supabase/service";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import EditEventForm from "./edit-event-form";
import QrCodeSection from "./qr-code-section";
import QRCode from "qrcode";
import { SeminarQrModal } from "./_components/seminar-qr-modal";

export const metadata = {
  title: "Edit Event - CAADS",
};

export default async function EditEventPage({
  params,
}: {
  params: { id: string };
}) {
  // budget, requirements and qr_secret can only be read by the service role, so
  // check the role here and do not rely on the layout alone.
  if (!(await isLeader())) redirect("/dashboard");
  const supabase = createServiceRoleClient();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", params.id)
    .single();

  if (!event) {
    notFound();
  }

  // Generate QR code data URL server-side
  let qrCodeDataUrl = "";
  const qrSecret = event.qr_secret || "";
  const origin = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const claimUrl = `${origin}/events/${event.id}/claim?secret=${qrSecret}`;

  try {
    // Without a secret every scan would fail, so show "No QR" until it is rotated
    if (qrSecret) qrCodeDataUrl = await QRCode.toDataURL(claimUrl, {
      width: 300,
      margin: 2,
      color: {
        dark: "#0A0A0A", // dark bg color
        light: "#F2EDE4", // ivory
      },
    });
  } catch (err) {
    console.error("Failed to generate QR code server-side:", err);
  }

  return (
    <div className="max-w-5xl space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/admin/events" className="text-muted hover:text-ivory transition-colors">
            <ArrowLeft size={24} />
          </Link>
          <div>
            <h1 className="font-display text-3xl font-bold text-ivory">Manage Event</h1>
            <p className="font-body text-muted mt-1">Edit details, view stats, and configure QR settings.</p>
          </div>
        </div>

        <SeminarQrModal
          eventId={event.id}
          eventTitle={event.title}
          eventSpeaker={event.speaker}
          eventVenue={event.venue}
          eventDate={event.date}
          eventTime={event.time}
          initialQrDataUrl={qrCodeDataUrl}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Edit Form */}
        <div className="lg:col-span-2 bg-bg-secondary border border-border-gold rounded-2xl p-6 md:p-8">
          <h2 className="font-display text-xl font-bold text-ivory mb-6">Event Details</h2>
          <EditEventForm event={event} />
        </div>

        {/* QR Code and Actions */}
        <div className="space-y-8">
          <div className="bg-bg-secondary border border-border-gold rounded-2xl p-6 flex flex-col items-center">
            <h2 className="font-display text-lg font-bold text-ivory mb-4 self-start">Event Check-In QR</h2>
            <QrCodeSection
              eventId={event.id}
              initialQrCodeDataUrl={qrCodeDataUrl}
              qrSecret={qrSecret}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
