import { CheckIcon, XIcon } from "lucide-react";
import {
  ATTENDANCE_LABEL,
  attendancePercent,
  dayOfMonth,
  daysInMonth,
  SESSION_LABEL,
  SESSIONS,
  weekday,
  WEEKDAYS,
  type AttendanceStatus,
  type DayMarks,
  type MonthMarks,
} from "@/lib/attendance";
import type { StudentSession } from "@/lib/database.types";
import { formatMonth } from "@/lib/format";
import { cn } from "@/lib/utils";

const TONE: Record<AttendanceStatus, string> = { present: "bg-emerald-100 text-emerald-900", absent: "bg-red-100 text-red-900" };

export function AttendanceIcon({ status, className }: { status: AttendanceStatus; className?: string }) {
  const Icon = status === "present" ? CheckIcon : XIcon;
  return <Icon aria-hidden="true" strokeWidth={3} className={cn("size-4", className)} />;
}

export function AttendanceBadge({ status }: { status: AttendanceStatus | null }) {
  return (
    <span className={cn("inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold", status ? TONE[status] : "bg-muted text-muted-foreground")}>
      {status ? <AttendanceIcon status={status} /> : null}
      {status ? ATTENDANCE_LABEL[status] : "Not marked"}
    </span>
  );
}

/**
 * One month as a wall calendar: green tick for present, red cross for absent.
 * For someone who trains in both sessions each day has two halves, morning then evening.
 */
export function AttendanceCalendar({
  month,
  marks,
  today,
  session,
}: {
  month: string;
  marks: Record<string, DayMarks>;
  today: string;
  session: StudentSession | null;
}) {
  const split = session === "both" || SESSIONS.every((s) => Object.values(marks).some((d) => d[s]));
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => i + 1);
  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-sm font-semibold text-muted-foreground" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1.5" aria-label={`Attendance in ${formatMonth(`${month}-01`)}`}>
        {days.map((d) => {
          const date = dayOfMonth(month, d);
          const mark = marks[String(d)] ?? {};
          const status = split ? undefined : (mark.morning ?? mark.evening);
          return (
            <li
              key={d}
              style={d === 1 ? { gridColumnStart: weekday(date) + 1 } : undefined}
              className={cn(
                "grid min-h-13 content-center justify-items-center rounded-lg text-base font-semibold tabular-nums",
                status ? TONE[status] : date > today ? "text-muted-foreground" : "bg-muted/60 text-muted-foreground",
                date === today && "ring-2 ring-primary",
              )}
            >
              {d}
              {status ? (
                <>
                  <AttendanceIcon status={status} />
                  <span className="sr-only">{ATTENDANCE_LABEL[status]}</span>
                </>
              ) : null}
              {split && date <= today ? (
                <span className="grid w-full grid-cols-2 gap-0.5 px-0.5">
                  {SESSIONS.map((s) => (
                    <span key={s} className={cn("grid min-h-6 place-items-center rounded-md text-xs", mark[s] ? TONE[mark[s]] : "bg-muted text-muted-foreground")}>
                      <span className="sr-only">
                        {SESSION_LABEL[s]}: {mark[s] ? ATTENDANCE_LABEL[mark[s]] : "Not marked"}
                      </span>
                      {mark[s] ? <AttendanceIcon status={mark[s]} /> : <span aria-hidden="true">–</span>}
                    </span>
                  ))}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 flex flex-wrap items-center gap-2">
        <AttendanceBadge status="present" />
        <AttendanceBadge status="absent" />
        <AttendanceBadge status={null} />
      </p>
      {split ? <p className="mt-2 text-base text-muted-foreground">On each day, left is morning and right is evening.</p> : null}
    </div>
  );
}

/** "8 of 10 sessions" with a bar. */
export function AttendanceTotal({ present, absent }: { present: number; absent: number }) {
  const percent = attendancePercent(present, absent);
  if (percent === null) return <p className="text-base text-muted-foreground">No attendance marked in this month yet.</p>;
  return (
    <div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-3xl font-bold tabular-nums">
          {present} of {present + absent} sessions
        </span>
        <span className="text-lg font-semibold text-muted-foreground tabular-nums">{percent}%</span>
      </p>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-base text-muted-foreground">
        Present {present}, absent {absent}
      </p>
    </div>
  );
}

/** Earlier months, newest first. */
export function AttendanceMonths({ rows }: { rows: MonthMarks[] }) {
  return (
    <ul className="divide-y">
      {rows.map((r) => (
        <li key={r.month} className="flex min-h-12 items-center justify-between gap-3 py-2 text-base">
          <span className="font-semibold">{formatMonth(r.month)}</span>
          <span className="text-muted-foreground tabular-nums">
            {r.present} of {r.present + r.absent} sessions · {attendancePercent(r.present, r.absent)}%
          </span>
        </li>
      ))}
    </ul>
  );
}
