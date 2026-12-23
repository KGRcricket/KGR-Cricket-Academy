"use client";

import Link from "next/link";
import { ExportButtons, type ExportColumn } from "@/components/export-buttons";
import { ATTENDANCE_LABEL, dayOfMonth, daysInMonth, weekday, WEEKDAYS, type AttendanceStatus } from "@/lib/attendance";
import type { Session } from "@/lib/database.types";
import { cn } from "@/lib/utils";

export type RegisterRow = {
  id: string;
  name: string;
  code: string;
  training: string;
  present: number;
  absent: number;
  percent: number | null;
  marks: Record<string, AttendanceStatus>;
};

const LETTER: Record<AttendanceStatus, string> = { present: "P", absent: "A" };
const TONE: Record<AttendanceStatus, string> = { present: "bg-emerald-100 text-emerald-900", absent: "bg-red-100 text-red-900" };

/** Totals come first, so they are on screen on a phone too; the days scroll sideways. */
export function Register({ month, session, rows, lastDay, filters }: { month: string; session: Session; rows: RegisterRow[]; lastDay: number; filters: React.ReactNode }) {
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => i + 1);

  const sheet = rows.map((r) => ({
    code: r.code,
    name: r.name,
    training: r.training,
    present: r.present,
    absent: r.absent,
    percent: r.percent === null ? "" : `${r.percent}%`,
    ...Object.fromEntries(days.map((d) => [`day${d}`, r.marks[d] ? LETTER[r.marks[d]] : ""])),
  }));
  const columns = [
    { key: "code", label: "Student ID" },
    { key: "name", label: "Name" },
    { key: "training", label: "Training" },
    { key: "present", label: "Present" },
    { key: "absent", label: "Absent" },
    { key: "percent", label: "Attendance" },
    ...days.map((d) => ({ key: `day${d}`, label: `${d} ${WEEKDAYS[weekday(dayOfMonth(month, d))]}` })),
  ] as ExportColumn<(typeof sheet)[number]>[];

  const head = "h-14 px-2 text-center text-sm font-semibold text-muted-foreground";
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {filters}
          <p className="flex items-center gap-2 text-base text-muted-foreground">
            <span className={cn("grid size-8 place-items-center rounded-md font-bold", TONE.present)}>P</span> Present
            <span className={cn("ml-2 grid size-8 place-items-center rounded-md font-bold", TONE.absent)}>A</span> Absent
          </p>
        </div>
        <ExportButtons rows={sheet} columns={columns} filename={`attendance-${month}-${session}`} sheetName={`Attendance ${month} ${session}`} />
      </div>

      {rows.length ? (
        <div className="relative overflow-x-auto rounded-xl border bg-card" tabIndex={0} role="region" aria-label="Attendance register">
          <table className="w-full border-separate border-spacing-0 text-base">
            <thead>
              <tr className="[&>th]:border-b">
                <th scope="col" className={cn(head, "sticky left-0 z-10 bg-card px-4 text-left")}>
                  Student
                </th>
                <th scope="col" className={head}>Present</th>
                <th scope="col" className={head}>Absent</th>
                <th scope="col" className={cn(head, "border-r")}>%</th>
                {days.map((d) => {
                  const date = dayOfMonth(month, d);
                  const label = (
                    <>
                      <span className="block text-base text-foreground tabular-nums">{d}</span>
                      <span className="block text-xs font-medium">{WEEKDAYS[weekday(date)]}</span>
                    </>
                  );
                  return (
                    <th key={d} scope="col" className={cn(head, "min-w-10 px-0.5")}>
                      {d <= lastDay ? (
                        <Link href={`/attendance?date=${date}&session=${session}`} aria-label={`Open ${date}`} className="block rounded-md py-1 hover:bg-muted">
                          {label}
                        </Link>
                      ) : (
                        label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="[&:not(:last-child)>*]:border-b">
                  <th scope="row" className="sticky left-0 z-10 max-w-36 min-w-36 bg-card px-4 py-2 text-left sm:max-w-64 sm:min-w-52">
                    <Link href={`/students/${r.id}`} className="block py-2.5 leading-tight font-semibold hover:underline sm:py-0 sm:leading-normal">
                      {r.name}
                    </Link>
                    <span className="block text-sm font-normal text-muted-foreground">{r.code}</span>
                  </th>
                  <td className="px-2 text-center font-semibold text-emerald-800 tabular-nums">{r.present}</td>
                  <td className="px-2 text-center font-semibold text-red-700 tabular-nums">{r.absent}</td>
                  <td className="border-r px-2 text-center tabular-nums">{r.percent === null ? "—" : `${r.percent}%`}</td>
                  {days.map((d) => {
                    const status = r.marks[d];
                    return (
                      <td key={d} className="px-0.5 text-center">
                        {status ? (
                          <span className={cn("mx-auto grid size-9 place-items-center rounded-md font-bold", TONE[status])}>
                            <span aria-hidden="true">{LETTER[status]}</span>
                            <span className="sr-only">{ATTENDANCE_LABEL[status]}</span>
                          </span>
                        ) : (
                          <span className="text-border" aria-hidden="true">·</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl border bg-card p-6 text-center text-base text-muted-foreground">No students in this session this month.</p>
      )}
    </>
  );
}
