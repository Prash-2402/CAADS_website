"use client";

import { useState, useRef, useEffect } from "react";
import { Camera, X, CheckCircle2, AlertCircle, RefreshCw, QrCode } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { processScan } from "@/app/admin/scan/actions";
import { useRouter } from "next/navigation";

interface StaffBadgeScannerModalProps {
  eventId: string;
}

export function StaffBadgeScannerModal({ eventId }: StaffBadgeScannerModalProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ success: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  // Goes up on every start and close, so a scanner that finishes starting after
  // the window was closed knows to switch the camera off again.
  const sessionRef = useRef(0);
  const containerId = "staff-badge-reader";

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
            // Temporarily pause camera on scan
            try {
              if (html5Qrcode.isScanning) {
                await html5Qrcode.stop();
              }
            } catch (e) {}

            setIsScanning(false);
            setLoading(true);

            const res = await processScan(eventId, decodedText);
            setLoading(false);

            if (res.success) {
              setStatusMsg({
                success: true,
                text: `Checked in ${res.name}! Periods: ${res.periods?.join(", ") || "Approved"}`,
              });
              router.refresh();
            } else {
              setStatusMsg({
                success: false,
                text: res.error || "Failed to verify student badge.",
              });
            }
          },
          () => {} // Ignore frame errors
        );
        if (session !== sessionRef.current) await html5Qrcode.stop();
      } catch (err: any) {
        if (session !== sessionRef.current) return;
        setIsScanning(false);
        setStatusMsg({
          success: false,
          text: err?.message || "Could not access camera. Please check permissions.",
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
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gold text-bg font-bold text-sm hover:bg-gold-bright transition-all shadow-md active:scale-95"
      >
        <QrCode size={18} />
        <span>Scan Student Badge (Staff Scan)</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-bg/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-bg-secondary border border-border-gold rounded-2xl p-6 max-w-md w-full space-y-6 relative shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border-gold/30 pb-4">
              <div className="flex items-center gap-2">
                <Camera className="text-gold" size={22} />
                <h3 className="font-display font-bold text-xl text-ivory">Scan Student Personal QR</h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-muted hover:text-ivory transition-colors p-1 rounded-lg hover:bg-gold/10"
              >
                <X size={20} />
              </button>
            </div>

            {/* Status Alert */}
            {statusMsg && (
              <div
                className={`p-4 rounded-xl text-xs font-body flex items-center gap-3 border ${
                  statusMsg.success
                    ? "bg-green-500/10 border-green-500/20 text-green-400 font-semibold"
                    : "bg-red-500/10 border-red-500/20 text-red-400 font-semibold"
                }`}
              >
                {statusMsg.success ? <CheckCircle2 size={20} className="shrink-0" /> : <AlertCircle size={20} className="shrink-0" />}
                <span>{statusMsg.text}</span>
              </div>
            )}

            {/* Camera Frame */}
            <div className="relative rounded-2xl overflow-hidden bg-bg border border-border-gold/40 flex flex-col items-center justify-center min-h-[280px]">
              <div id={containerId} className="w-full h-full min-h-[280px]" />

              {loading && (
                <div className="absolute inset-0 bg-bg/80 flex flex-col items-center justify-center space-y-3">
                  <div className="w-8 h-8 border-2 border-gold border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs text-gold font-mono font-bold">Verifying Student Badge...</span>
                </div>
              )}
            </div>

            <p className="text-center text-xs text-muted font-body">
              Scan student&apos;s personal QR badge (`/id/user/key`) to mark them present instantly.
            </p>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-2">
              {!isScanning && (
                <button
                  type="button"
                  onClick={startScanner}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gold text-bg font-bold text-xs hover:bg-gold-bright transition-colors"
                >
                  <RefreshCw size={16} />
                  Scan Next Badge
                </button>
              )}
              <button
                type="button"
                onClick={closeModal}
                className="flex-1 py-2.5 rounded-xl bg-bg border border-border-gold/40 text-ivory text-xs font-semibold hover:bg-gold/10 transition-colors"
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
