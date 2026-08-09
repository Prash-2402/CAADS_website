"use client";

import { useState } from "react";
import { Edit2, X, Check, Clock, Calendar, ShieldCheck, Tag } from "lucide-react";
import { updateAttendanceRecord } from "../actions";
import { sortPeriods } from "@/lib/periods";

interface EditAttendanceModalProps {
  eventId: string;
  userId: string;
  userName: string;
  userRegNo: string;
  userRole?: string;
  currentAttendance?: {
    status?: "pending" | "approved" | "rejected";
    method?: "qr_self" | "staff_scan" | "manual" | "self_claim";
    check_in_time?: string | null;
    periods_present?: string[] | null;
  } | null;
}

const PRESET_PERIODS = ["P1", "P2", "P3", "P4", "P5", "P6"];

export function EditAttendanceModal({
  eventId,
  userId,
  userName,
  userRegNo,
  userRole = "Student",
  currentAttendance,
}: EditAttendanceModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">(
    currentAttendance?.status || "approved"
  );
  const [method, setMethod] = useState<
    "qr_self" | "staff_scan" | "manual" | "self_claim"
  >(currentAttendance?.method || "manual");

  // Format check-in time for datetime-local input
  const initialTime = currentAttendance?.check_in_time
    ? new Date(currentAttendance.check_in_time).toISOString().slice(0, 16)
    : new Date().toISOString().slice(0, 16);

  const [checkInTime, setCheckInTime] = useState(initialTime);
  const [periods, setPeriods] = useState<string[]>(
    currentAttendance?.periods_present || []
  );
  const [customPeriodInput, setCustomPeriodInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleOpen = () => {
    setStatus(currentAttendance?.status || "approved");
    setMethod(currentAttendance?.method || "manual");
    setCheckInTime(
      currentAttendance?.check_in_time
        ? new Date(currentAttendance.check_in_time).toISOString().slice(0, 16)
        : new Date().toISOString().slice(0, 16)
    );
    setPeriods(sortPeriods(currentAttendance?.periods_present));
    setError("");
    setIsOpen(true);
  };

  const togglePeriod = (p: string) => {
    if (periods.includes(p)) {
      setPeriods(sortPeriods(periods.filter((item) => item !== p)));
    } else {
      setPeriods(sortPeriods([...periods, p]));
    }
  };

  const addCustomPeriod = () => {
    const trimmed = customPeriodInput.trim().toUpperCase();
    if (trimmed && !periods.includes(trimmed)) {
      setPeriods(sortPeriods([...periods, trimmed]));
      setCustomPeriodInput("");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await updateAttendanceRecord({
      eventId,
      userId,
      status,
      method,
      periodsPresent: periods,
      checkInTime,
    });

    setLoading(false);
    if (res.success) {
      setIsOpen(false);
    } else {
      setError(res.error || "Failed to update attendance.");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="p-2 text-gold hover:bg-gold/10 rounded-lg transition-colors border border-gold/30 flex items-center gap-1 text-xs font-semibold"
        title="Edit all attendance details"
      >
        <Edit2 size={14} />
        <span>Edit</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-bg-secondary border border-border-gold rounded-2xl max-w-lg w-full p-6 md:p-8 shadow-2xl space-y-6 relative text-left">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border-gold/30 pb-4">
              <div>
                <h3 className="font-display text-xl font-bold text-ivory">
                  Edit Attendance Details
                </h3>
                <p className="font-body text-xs text-muted mt-0.5">
                  {userName} ({userRegNo || "No USN"}) • <span className="capitalize">{userRole}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-muted hover:text-ivory hover:bg-bg transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs font-body">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-5 font-body">
              {/* Attendance Status Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-ivory uppercase tracking-wider">
                  Attendance Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["approved", "pending", "rejected"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatus(s)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold capitalize transition-all ${
                        status === s
                          ? s === "approved"
                            ? "bg-green-500/20 text-green-400 border-green-500 shadow-sm"
                            : s === "pending"
                            ? "bg-yellow-500/20 text-yellow-400 border-yellow-500 shadow-sm"
                            : "bg-red-500/20 text-red-400 border-red-500 shadow-sm"
                          : "bg-bg text-muted border-border-gold/30 hover:border-gold/50"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Attendance Method Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-ivory uppercase tracking-wider">
                  Check-In Method
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as any)}
                  className="w-full bg-bg border border-border-gold/30 rounded-xl px-4 py-2.5 text-ivory text-sm focus:border-gold focus:ring-1 focus:ring-gold outline-none"
                >
                  <option value="manual">Manual Entry (Volunteer / Staff)</option>
                  <option value="staff_scan">Staff / Volunteer Scan</option>
                  <option value="qr_self">Self QR Scan</option>
                  <option value="self_claim">Self Claim</option>
                </select>
              </div>

              {/* Check-In Time */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-ivory uppercase tracking-wider">
                  Check-In Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  className="w-full bg-bg border border-border-gold/30 rounded-xl px-4 py-2.5 text-ivory text-sm focus:border-gold focus:ring-1 focus:ring-gold outline-none"
                />
              </div>

              {/* Periods Present */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-ivory uppercase tracking-wider">
                  Periods Present
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {PRESET_PERIODS.map((p) => {
                    const active = periods.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => togglePeriod(p)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all border ${
                          active
                            ? "bg-gold text-bg border-gold shadow-sm"
                            : "bg-bg text-muted border-border-gold/30 hover:border-gold"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customPeriodInput}
                    onChange={(e) => setCustomPeriodInput(e.target.value)}
                    placeholder="Add custom period (e.g. P7)"
                    className="flex-1 bg-bg border border-border-gold/30 rounded-xl px-3 py-1.5 text-ivory text-xs focus:border-gold outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomPeriod}
                    className="px-3 py-1.5 rounded-xl bg-gold/10 text-gold border border-gold/40 text-xs font-semibold hover:bg-gold hover:text-bg transition-colors"
                  >
                    Add
                  </button>
                </div>

                {periods.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {periods.map((p) => (
                      <span
                        key={p}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gold/20 text-gold text-xs font-bold border border-gold/40"
                      >
                        {p}
                        <button
                          type="button"
                          onClick={() => togglePeriod(p)}
                          className="hover:text-red-400"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-border-gold/30">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-bg border border-border-gold/50 text-ivory text-xs font-semibold hover:bg-gold/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-xl bg-gold text-bg text-xs font-bold hover:bg-gold-bright transition-colors shadow-sm disabled:opacity-50"
                >
                  {loading ? "Saving..." : "Save Attendance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
