/**
 * All club dates and times are in IST. Production servers run in UTC, so never
 * rely on the server's local timezone when parsing or displaying a time.
 */
const TIMEZONE = "Asia/Kolkata";

/** Calendar date in IST as "YYYY-MM-DD", optionally offset by whole days. */
export function todayIST(offsetDays = 0): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(
    new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000),
  );
}

/** True when a "YYYY-MM-DD" event date is before today in IST. */
export function isPastDate(date: string): boolean {
  return date < todayIST();
}

/** ISO timestamp -> value for <input type="datetime-local">, in IST. */
export function toISTInputValue(iso?: string | null): string {
  const date = iso ? new Date(iso) : new Date();
  return new Date(date.getTime() + 330 * 60 * 1000).toISOString().slice(0, 16);
}

/** Value of <input type="datetime-local"> (meant as IST) -> ISO timestamp. */
export function fromISTInputValue(value: string): string {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  const date = match ? new Date(`${match[1]}T${match[2]}:00+05:30`) : null;
  if (!date || Number.isNaN(date.getTime())) throw new Error("Invalid date and time");
  return date.toISOString();
}

export function formatDateIST(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatTimeIST(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateTimeIST(iso: string): string {
  return `${formatDateIST(iso)}, ${formatTimeIST(iso)}`;
}
