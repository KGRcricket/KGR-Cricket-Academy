import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Address of a student's photo (served by app/student-photo). Changes with every new photo, so browsers never show the old one. */
const photoUrl = (p: { student_id: string; updated_at: string }) => `/student-photo/${p.student_id}?v=${Date.parse(p.updated_at)}`;

/**
 * Photo addresses by student id, for the students the signed-in user may see.
 * Photos are an extra: if they can't be loaded, pages show initials instead.
 */
export async function loadPhotoUrls(studentId?: string): Promise<Map<string, string>> {
  const supabase = await createClient();
  let query = supabase.from("student_photos").select("student_id, updated_at");
  if (studentId) query = query.eq("student_id", studentId);
  const { data, error } = await query;
  if (error) console.error("Could not load student photos:", error.message);
  return new Map((data ?? []).map((p) => [p.student_id, photoUrl(p)]));
}
