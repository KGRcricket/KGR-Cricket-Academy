import type { Metadata } from "next";
import Link from "next/link";
import { MonthPicker } from "@/components/month-picker";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { attendancePercent, currentSession, dayOfMonth, daysInMonth, inSession, isSession } from "@/lib/attendance";
import { requireRole } from "@/lib/auth";
import { currentMonthKey, formatMonth, shiftMonth, todayISO, toMonthStart } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AttendanceTabs } from "../tabs";
import { Register, type RegisterRow } from "./register";

export const metadata: Metadata = { title: "Attendance register" };

/** The month's register for one session: a row per student, a column per day. */
export default async function AttendanceMonthPage({ searchParams }: PageProps<"/attendance/month">) {
  await requireRole("viewer");
  const sp = await searchParams;
  const month = typeof sp.month === "string" && toMonthStart(sp.month) ? sp.month.slice(0, 7) : currentMonthKey();
  const typeId = typeof sp.type === "string" && /^\d+$/.test(sp.type) ? Number(sp.type) : null;
  const time = isSession(sp.session) ? sp.session : currentSession();
  const today = todayISO();

  const supabase = await createClient();
  const [students, marks, types] = await Promise.all([
    supabase
      .from("v_students")
      .select("id, full_name, student_code, training_type, training_type_id, session, status")
      .lt("join_date", `${shiftMonth(month, 1)}-01`)
      .order("full_name"),
    supabase.from("v_attendance_months").select("*").eq("month", `${month}-01`).eq("session", time),
    supabase.from("training_types").select("id, name").order("name"),
  ]);
  const error = students.error ?? marks.error;
  const byStudent = new Map((marks.data ?? []).map((m) => [m.student_id, m]));

  const rows: RegisterRow[] = (students.data ?? [])
    .filter((s) => (typeId === null || s.training_type_id === typeId) && ((s.status === "active" && inSession(s.session, time)) || byStudent.has(s.id)))
    .map((s) => {
      const m = byStudent.get(s.id);
      const present = m?.present ?? 0;
      const absent = m?.absent ?? 0;
      return {
        id: s.id,
        name: s.full_name,
        code: s.student_code,
        training: s.training_type,
        present,
        absent,
        percent: attendancePercent(present, absent),
        marks: m?.marks ?? {},
      };
    });
  const lastDay = month === today.slice(0, 7) ? Number(today.slice(8)) : month < today ? daysInMonth(month) : 0;
  const link = (type: number | null) => `/attendance/month?month=${month}&session=${time}${type === null ? "" : `&type=${type}`}`;

  return (
    <>
      <PageHeader title="Attendance" description={`Register for ${formatMonth(`${month}-01`)}`} actions={<MonthPicker value={month} />} />
      <AttendanceTabs active="month" day={lastDay ? dayOfMonth(month, lastDay) : today} month={month} session={time} type={typeId} />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load attendance: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <Register
          month={month}
          session={time}
          rows={rows}
          lastDay={lastDay}
          filters={
            (types.data ?? []).length > 1 ? (
              <div className="flex flex-wrap gap-1">
                {[{ id: null, name: "All training" }, ...(types.data ?? [])].map((t) => (
                  <Link key={t.id ?? "all"} href={link(t.id)} className={buttonVariants({ variant: typeId === t.id ? "secondary" : "ghost" })}>
                    {t.name}
                  </Link>
                ))}
              </div>
            ) : null
          }
        />
      )}
    </>
  );
}
