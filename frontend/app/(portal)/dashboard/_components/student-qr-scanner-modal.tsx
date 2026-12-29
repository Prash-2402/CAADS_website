"use client";

import { useState, useRef, useEffect } from "react";
import { QrCode, X, CheckCircle2, AlertCircle, Camera } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { claimEventAttendance } from "@/app/admin/scan/actions";
import { useRouter } from "next/navigation";

export function StudentQrScannerModal() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ success: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  // Goes up on every start and close, so a scanner that finishes starting after
  // the window was closed knows to switch the camera off again.
  const sessionRef = useRef(0);
  const containerId = "student-qr-reader";

  useEffect(() => {
    const session = sessionRef;
    return () => {
      session.current++;
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const startScanner = async () => {
    setStatusMsg(null);
    setIsScanning(true);
    const session = ++sessionRef.current;
    let handled = false; // the camera can report one code several times

    setTimeout(async () => {
      if (session !== sessionRef.current) return;
      try {
        const html5Qrcode = new Html5Qrcode(containerId);
        scannerRef.current = html5Qrcode;

        await html5Qrcode.start(
          { facingMode: "environment" },
          { fps: 10 },
          async (decodedText) => {
            if (handled || session !== sessionRef.current) return;
            handled = true;
            try {
              if (html5Qrcode.isScanning) {
                await html5Qrcode.stop();
              }
            } catch (e) {}

            setIsScanning(false);
            setLoading(true);

            let eventId = "";
            let secret = "";

            try {
              if (decodedText.includes("/claim?secret=")) {
                const url = new URL(decodedText);
                const pathParts = url.pathname.split("/");
                eventId = pathParts[pathParts.indexOf("events") + 1];
                secret = url.searchParams.get("secret") || "";
              } else {
                const parsed = JSON.parse(decodedText);
                eventId = parsed.eventId;
                secret = parsed.secret;
              }
            } catch (err) {
              setLoading(false);
              setStatusMsg({
                success: false,
                text: "Invalid QR format. Please scan a valid CAADS Seminar QR code.",
              });
              return;
            }

            if (!eventId || !secret) {
              setLoading(false);
              setStatusMsg({
                success: false,
                text: "Could not read Event ID or Secret from QR code.",
              });
              return;
            }

            const res = await claimEventAttendance(eventId, secret);
            setLoading(false);

            if (res.success) {
              setStatusMsg({
                success: true,
                text: "Attendance registered and verified successfully!",
              });
              router.refresh();
            } else {
              setStatusMsg({
                success: false,
                text: res.error || "Attendance verification failed.",
              });
            }
          },
          () => {}
        );
        if (session !== sessionRef.current) await html5Qrcode.stop();
      } catch (err: any) {
        if (session !== sessionRef.current) return;
        setIsScanning(false);
        setStatusMsg({
          success: false,
          text: err?.message || "Could not access camera. Please check browser permissions.",
        });
      }
    }, 300);
  };

  const closeModal = () => {
    sessionRef.current++;
    setLoading(false);
    if (scannerRef.current && scannerRef.current.isScanning) {
      scannerRef.current.stop().catch(() => {});
    }
    setIsScanning(false);
    setStatusMsg(null);
    setIsOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          startScanner();
        }}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold text-bg font-bold text-xs hover:bg-gold-bright transition-all shadow-md active:scale-95"
      >
        <QrCode size={16} />
        <span>Scan Seminar QR</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-bg/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-bg-secondary border border-border-gold rounded-2xl p-6 max-w-md w-full space-y-6 relative shadow-2xl animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border-gold/30 pb-4">
              <div className="flex items-center gap-2">
                <Camera className="text-gold" size={20} />
                <h3 className="font-display font-bold text-lg text-ivory">Scan Seminar QR Code</h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-muted hover:text-ivory transition-colors p-1 rounded-lg hover:bg-gold/10"
              >
                <X size={20} />
              </button>
            </div>

            {/* Status Message */}
            {statusMsg && (
              <div
                className={`p-4 rounded-xl text-xs font-body flex items-center gap-3 border ${
                  statusMsg.success
                    ? "bg-green-500/10 border-green-500/20 text-green-400"
                    : "bg-red-500/10 border-red-500/20 text-red-400"
                }`}
              >
                {statusMsg.success ? <CheckCircle2 size={20} className="shrink-0" /> : <AlertCircle size={20} className="shrink-0" />}
                <span>{statusMsg.text}</span>
              </div>
            )}

            {/* Camera View Area */}
            <div className="relative rounded-2xl overflow-hidden bg-bg border border-border-gold/40 flex flex-col items-center justify-center min-h-[280px]">
              <div id={containerId} className="w-full h-full min-h-[280px]" />

              {loading && (
                <div className="absolute inset-0 bg-bg/80 flex flex-col items-center justify-center space-y-3">
                  <div className="w-8 h-8 border-2 border-gold border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs text-gold font-mono font-bold">Verifying Attendance...</span>
                </div>
              )}
            </div>

            <p className="text-center text-xs text-muted font-body">
              Point your camera at the projected seminar screen to check in automatically.
            </p>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={closeModal}
                className="w-full py-2.5 rounded-xl bg-bg border border-border-gold/50 text-ivory text-xs font-semibold hover:bg-gold/10 transition-colors"
              >
                Close Scanner
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
