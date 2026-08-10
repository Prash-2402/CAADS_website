"use client";

import { useState, useEffect, useTransition } from "react";
import { Maximize2, Minimize2, RefreshCw, X, Users, CheckCircle, QrCode } from "lucide-react";
import { rotateQrSecret } from "@/app/admin/events/actions";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type SeminarQrModalProps = {
  eventId: string;
  eventTitle: string;
  eventSpeaker?: string | null;
  eventVenue?: string | null;
  eventDate?: string | null;
  eventTime?: string | null;
  initialQrDataUrl: string;
  qrSecret: string;
};

export function SeminarQrModal({
  eventId,
  eventTitle,
  eventSpeaker,
  eventVenue,
  eventDate,
  eventTime,
  initialQrDataUrl,
  qrSecret,
}: SeminarQrModalProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [checkInCount, setCheckInCount] = useState(0);
  const [isPending, startTransition] = useTransition();

  // Fetch live check-in count periodically when projected
  useEffect(() => {
    if (!isOpen) return;

    const supabase = createClient();

    const fetchCheckInCount = async () => {
      const { count } = await supabase
        .from("attendance")
        .select("*", { count: "exact", head: true })
        .eq("event_id", eventId)
        .eq("status", "approved");
      
      setCheckInCount(count || 0);
    };

    fetchCheckInCount();
    const interval = setInterval(fetchCheckInCount, 3000);

    return () => clearInterval(interval);
  }, [isOpen, eventId]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleRotateSecret = () => {
    if (!confirm("Rotate QR Secret? Existing projected QR code will be invalidated.")) {
      return;
    }
    startTransition(async () => {
      const res = await rotateQrSecret(eventId);
      if (res.success) {
        router.refresh();
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold text-bg font-bold text-sm hover:bg-gold-bright transition-all shadow-md active:scale-95"
      >
        <QrCode size={18} />
        <span>Project Seminar QR (Fullscreen)</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0A] flex flex-col justify-between p-6 md:p-12 animate-fade-in text-ivory">
          {/* Top Bar / Controls */}
          <div className="flex items-center justify-between border-b border-border-gold/30 pb-6">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 rounded-full bg-gold/20 text-gold border border-gold/40 text-xs font-mono font-bold uppercase tracking-wider">
                Auditorium Seminar Mode
              </span>
              <span className="text-xs text-muted font-body hidden md:inline">
                Project this screen onto the main stage display
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRotateSecret}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-bg-secondary border border-border-gold/50 text-ivory text-xs font-semibold hover:bg-gold/10 transition-colors"
                title="Invalidate current QR and generate new secret"
              >
                <RefreshCw size={14} className={isPending ? "animate-spin" : ""} />
                Rotate Secret
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-2.5 rounded-xl bg-bg-secondary border border-border-gold/50 text-ivory hover:text-gold transition-colors"
                title="Toggle Fullscreen"
              >
                {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2.5 rounded-xl bg-gold/10 text-gold border border-gold/40 hover:bg-gold hover:text-bg transition-colors"
                title="Close Seminar Projection"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Center Main Stage Content */}
          <div className="flex-1 my-auto flex flex-col lg:flex-row items-center justify-center gap-12 max-w-7xl mx-auto w-full py-8">
            {/* Event Overview Info */}
            <div className="flex-1 space-y-6 text-center lg:text-left">
              <div>
                <span className="text-gold font-mono text-sm uppercase tracking-widest block mb-2 font-semibold">
                  CAADS Official Seminar Check-In
                </span>
                <h1 className="font-display text-4xl md:text-6xl font-bold text-ivory leading-tight tracking-tight">
                  {eventTitle}
                </h1>
              </div>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 text-muted text-sm md:text-base font-body">
                {eventSpeaker && (
                  <div className="px-4 py-2 rounded-xl bg-bg-secondary border border-border-gold/30 text-ivory font-medium">
                    Speaker: <span className="text-gold">{eventSpeaker}</span>
                  </div>
                )}
                {eventVenue && (
                  <div className="px-4 py-2 rounded-xl bg-bg-secondary border border-border-gold/30 text-ivory font-medium">
                    Venue: <span className="text-gold">{eventVenue}</span>
                  </div>
                )}
                {eventDate && (
                  <div className="px-4 py-2 rounded-xl bg-bg-secondary border border-border-gold/30 text-ivory font-medium">
                    Date: <span className="text-gold">{eventDate}</span>
                  </div>
                )}
              </div>

              {/* Instructions */}
              <div className="p-6 rounded-2xl bg-bg-secondary/80 border border-border-gold/40 space-y-2">
                <h3 className="font-display font-bold text-lg text-ivory flex items-center justify-center lg:justify-start gap-2">
                  <CheckCircle className="text-gold" size={20} />
                  How to Register Your Attendance
                </h3>
                <p className="font-body text-sm text-muted">
                  Open your mobile camera or log in to <span className="text-gold font-mono">localhost:3000/login</span> and scan the QR code on screen.
                </p>
              </div>
            </div>

            {/* Giant QR Display Card */}
            <div className="flex-1 flex flex-col items-center justify-center space-y-6">
              <div className="p-6 md:p-8 bg-ivory rounded-3xl shadow-2xl border-4 border-gold flex flex-col items-center justify-center animate-scale-in">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={initialQrDataUrl}
                  alt="Unified Seminar Check-In QR"
                  className="w-72 h-72 md:w-96 md:h-96 object-contain rounded-xl"
                />
                <span className="mt-3 text-bg font-mono font-bold text-xs uppercase tracking-widest">
                  Scan to Check In • CAADS Seminar
                </span>
              </div>

              {/* Real-time Live Counter */}
              <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-gold/15 border border-gold/40 text-ivory font-display shadow-lg">
                <Users className="text-gold animate-pulse" size={24} />
                <div className="text-left">
                  <span className="block text-2xl md:text-3xl font-black text-gold leading-none font-mono">
                    {checkInCount}
                  </span>
                  <span className="text-xs text-muted font-body uppercase tracking-wider">
                    Students Checked In Live
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Bar */}
          <div className="border-t border-border-gold/30 pt-4 flex flex-col sm:flex-row items-center justify-between text-xs font-mono text-muted gap-2">
            <span>CAADS Seminar Attendance System • Christ University</span>
            <span>QR Secret: {qrSecret || "None"}</span>
          </div>
        </div>
      )}
    </>
  );
}
