import "server-only";
import { inSession, SESSIONS } from "@/lib/attendance";
import type { Session } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

export type SessionCounts = { present: number; absent: number; notMarked: number };
export type DayCounts = Record<Session, SessionCounts> | null;

/** How many students are marked present, absent and not yet, in each session of a day; null if attendance can't be loaded. */
export async function loadDayCounts(day: string): Promise<DayCounts> {
  const supabase = await createClient();
  const [marks, students] = await Promise.all([
    supabase.from("attendance").select("student_id, session, status").eq("day", day),
    supabase.from("students").select("id, session").eq("status", "active").lte("join_date", day),
  ]);
  const error = marks.error ?? students.error;
  if (error || !marks.data || !students.data) {
    console.error("Could not load attendance:", error?.message);
    return null;
  }
  const count = (session: Session): SessionCounts => {
    const here = marks.data.filter((a) => a.session === session);
    const marked = new Set(here.map((a) => a.student_id));
    const present = here.filter((a) => a.status === "present").length;
    return {
      present,
      absent: here.length - present,
      notMarked: students.data.filter((s) => inSession(s.session, session) && !marked.has(s.id)).length,
    };
  };
  return Object.fromEntries(SESSIONS.map((s) => [s, count(s)])) as Record<Session, SessionCounts>;
}
