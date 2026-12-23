/** Formatting and date helpers shared by server and client code. */

export const ACADEMY_TZ = "Asia/Kolkata";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const inrWhole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** ₹1,23,456.50 (Indian digit grouping). Whole rupees print without decimals. */
export function formatMoney(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "—";
  return Number.isInteger(n) ? inrWhole.format(n) : inr.format(n);
}

/** Today's date (YYYY-MM-DD) in the academy timezone. */
export function todayISO(now: Date = new Date(), tz = ACADEMY_TZ): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** "2026-03" for the current academy month. */
export function currentMonthKey(now: Date = new Date()): string {
  return todayISO(now).slice(0, 7);
}

/** Accepts "2026-03" or "2026-03-17" and returns "2026-03-01"; null if invalid. */
export function toMonthStart(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value.trim());
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return `${m[1]}-${m[2]}-01`;
}

/** Shift a "YYYY-MM" (or YYYY-MM-DD) month by n months, returning "YYYY-MM". */
export function shiftMonth(value: string, n: number): string {
  const [y, m] = value.split("-").map(Number);
  const idx = y * 12 + (m - 1) + n;
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-03-01" → "Mar 2026" */
export function formatMonth(value: string | null | undefined): string {
  if (!value) return "—";
  const [y, m] = value.split("-").map(Number);
  if (!y || !m) return value;
  return `${MONTHS[m - 1]} ${y}`;
}

/** "2026-03-07" → "07 Mar 2026"; also accepts ISO timestamps (shown in academy tz). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: ACADEMY_TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export const PAYMENT_MODE_LABEL: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank transfer",
  card: "Card",
  other: "Other",
};

export const STOCK_TXN_LABEL: Record<string, string> = {
  stock_in: "Received",
  issue: "Given",
  sale: "Sold",
  usage: "Used",
  adjustment: "Correction",
};

/** Digits only, for wa.me / tel: links. Assumes India (+91) for 10-digit numbers. */
export function phoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

/** "Good morning", by the academy's clock. */
export function greeting(now: Date = new Date()): string {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { timeZone: ACADEMY_TZ, hour: "numeric", hourCycle: "h23" }).format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/** "2026-12-23" → "Wednesday, 23 December" */
export function formatDayLong(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${date}T00:00:00Z`));
}

/** "Ravi Kumar" → "RK" */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((p) => p[0]!.toUpperCase()).join("") || "?";
}
