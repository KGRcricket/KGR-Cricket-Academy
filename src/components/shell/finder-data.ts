import "server-only";
import { loadPhotoUrls } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";

export type FinderStudent = {
  id: string;
  name: string;
  code: string;
  guardian: string;
  phone: string;
  training: string;
  photo: string | null;
  due: number;
  /** Unpaid months, oldest first. */
  fees: { id: string; fee_month: string; outstanding: number }[];
};

/** Everyone the desk may need to find: active students, and anyone who still owes. */
export async function loadFinderStudents(): Promise<FinderStudent[]> {
  const supabase = await createClient();
  const [students, fees, photos] = await Promise.all([
    supabase
      .from("v_students")
      .select("id, full_name, student_code, guardian_name, guardian_phone, training_type, status, outstanding")
      .order("full_name"),
    supabase
      .from("v_fee_records")
      .select("id, student_id, fee_month, outstanding")
      .neq("status", "void")
      .gt("outstanding", 0)
      .order("fee_month"),
    loadPhotoUrls(),
  ]);
  const error = students.error ?? fees.error;
  if (error) throw new Error(`Could not load students: ${error.message}`);

  const byStudent = new Map<string, FinderStudent["fees"]>();
  for (const f of fees.data ?? []) {
    byStudent.set(f.student_id, [...(byStudent.get(f.student_id) ?? []), { id: f.id, fee_month: f.fee_month, outstanding: Number(f.outstanding) }]);
  }
  return (students.data ?? [])
    .filter((s) => s.status === "active" || Number(s.outstanding) > 0)
    .map((s) => ({
      id: s.id,
      name: s.full_name,
      code: s.student_code,
      guardian: s.guardian_name,
      phone: s.guardian_phone,
      training: s.training_type,
      photo: photos.get(s.id) ?? null,
      due: Number(s.outstanding),
      fees: byStudent.get(s.id) ?? [],
    }));
}
