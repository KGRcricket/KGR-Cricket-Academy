import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { currentSession, inSession, isSession, isDay } from "@/lib/attendance";
import { hasRole, requireRole } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { loadPhotoUrls } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";
import { DaySheet } from "./day-sheet";
import { AttendanceTabs } from "./tabs";

export const metadata: Metadata = { title: "Attendance" };

/** Who came to one session. Staff and admins mark it here; read-only users see the same list. */
export default async function AttendancePage({ searchParams }: PageProps<"/attendance">) {
  const session = await requireRole("viewer");
  const canMark = hasRole(session, "staff");
  const today = todayISO();
  const { date, session: chosen } = await searchParams;
  const day = isDay(date) && date <= today ? date : today;
  const time = isSession(chosen) ? chosen : currentSession();

  const supabase = await createClient();
  const [students, marks, types, photos] = await Promise.all([
    supabase.from("students").select("id, full_name, student_code, training_type_id, session, status").lte("join_date", day).order("full_name"),
    supabase.from("attendance").select("student_id, status").eq("day", day).eq("session", time),
    supabase.from("training_types").select("id, name").order("name"),
    loadPhotoUrls(),
  ]);
  const error = students.error ?? marks.error;
  const markOf = new Map((marks.data ?? []).map((m) => [m.student_id, m.status]));

  return (
    <>
      <PageHeader title="Attendance" description={canMark ? "Mark who came to training." : "See who came to training."} />
      <AttendanceTabs active="day" day={day} month={day.slice(0, 7)} session={time} />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load attendance: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <DaySheet
          key={`${day} ${time}`}
          day={day}
          session={time}
          today={today}
          canMark={canMark}
          types={types.data ?? []}
          // Students who left, or moved to the other session, stay where they were marked.
          students={(students.data ?? [])
            .filter((s) => (s.status === "active" && inSession(s.session, time)) || markOf.has(s.id))
            .map((s) => ({
              id: s.id,
              name: s.full_name,
              code: s.student_code,
              typeId: s.training_type_id,
              photo: photos.get(s.id) ?? null,
              status: markOf.get(s.id) ?? null,
            }))}
        />
      )}
    </>
  );
}
