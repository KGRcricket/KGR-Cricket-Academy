/** Attendance helpers shared by server and client code. */
import type { Session, StudentSession, VAttendanceMonth } from "@/lib/database.types";
import { ACADEMY_TZ } from "@/lib/format";

export const SESSIONS = ["morning", "evening"] as const satisfies readonly Session[];
export const SESSION_LABEL: Record<StudentSession, string> = { morning: "Morning", evening: "Evening", both: "Both sessions" };
export const sessionLabel = (s: StudentSession | null) => (s ? SESSION_LABEL[s] : "No session yet");
export const isSession = (v: unknown): v is Session => v === "morning" || v === "evening";

/** Whether a student trains in this session. Nobody goes missing: without a chosen session they are in both lists. */
export const inSession = (student: StudentSession | null, session: Session) => student === null || student === "both" || student === session;

/** The session to open first: morning until 2 pm by the academy's clock, then evening. */
export function currentSession(now: Date = new Date()): Session {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { timeZone: ACADEMY_TZ, hour: "numeric", hourCycle: "h23" }).format(now));
  return hour < 14 ? "morning" : "evening";
}

export type AttendanceStatus = "present" | "absent";

export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = { present: "Present", absent: "Absent" };

/** Share of marked sessions the student came, as a whole number; null when nothing is marked. */
export function attendancePercent(present: number, absent: number): number | null {
  const marked = present + absent;
  return marked ? Math.round((present / marked) * 100) : null;
}

/** Number of days in "2026-02" (28). */
export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y!, m!, 0)).getUTCDate();
}

/** "2026-12" and 3 → "2026-12-03" */
export const dayOfMonth = (month: string, day: number) => `${month.slice(0, 7)}-${String(day).padStart(2, "0")}`;

/** 0 = Monday … 6 = Sunday */
export const weekday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Move a YYYY-MM-DD date by n days. */
export function shiftDay(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A real date written as YYYY-MM-DD. */
export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

/** The marks of one day, by session. */
export type DayMarks = Partial<Record<Session, AttendanceStatus>>;
export type MonthMarks = { month: string; present: number; absent: number; marks: Record<string, DayMarks> };

/** Puts a student's morning and evening rows of a month together. Keeps the order of the rows. */
export function joinSessions(rows: VAttendanceMonth[]): MonthMarks[] {
  const months = new Map<string, MonthMarks>();
  for (const r of rows) {
    const m = months.get(r.month) ?? { month: r.month, present: 0, absent: 0, marks: {} };
    m.present += r.present;
    m.absent += r.absent;
    for (const [day, status] of Object.entries(r.marks)) m.marks[day] = { ...m.marks[day], [r.session]: status };
    months.set(r.month, m);
  }
  return [...months.values()];
}
