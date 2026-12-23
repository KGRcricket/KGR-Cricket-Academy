import "server-only";
import { cache } from "react";
import { requireStudent } from "@/lib/auth";
import { joinSessions } from "@/lib/attendance";
import { BRAND_NAME } from "@/lib/brand";
import { loadPhotoUrls } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";

/**
 * Everything the student portal shows, loaded once per request.
 * Row-level security limits every query to the signed-in student's own rows.
 */
export const getPortalData = cache(async () => {
  const session = await requireStudent();
  const { studentId } = session;
  const supabase = await createClient();

  const [{ data: student }, { data: fees }, { data: payments }, { data: discounts }, { data: kit }, { data: settings }, photos, { data: attendance }, { data: proofs }] =
    await Promise.all([
      supabase.from("v_students").select("*").eq("id", studentId).maybeSingle(),
      supabase.from("v_fee_records").select("*").eq("student_id", studentId).neq("status", "void").order("fee_month", { ascending: false }),
      supabase.from("v_payments").select("*").eq("student_id", studentId).eq("voided", false).order("paid_on", { ascending: false }),
      supabase.from("v_discounts").select("*").eq("student_id", studentId).order("from_month", { ascending: false }),
      supabase.from("v_stock_transactions").select("*").eq("student_id", studentId).eq("voided", false).order("txn_date", { ascending: false }),
      supabase.from("academy_settings").select("academy_name").maybeSingle(),
      loadPhotoUrls(studentId),
      supabase.from("v_attendance_months").select("*").eq("student_id", studentId).order("month", { ascending: false }),
      supabase.from("v_payment_proofs").select("*").eq("student_id", studentId).order("created_at", { ascending: false }),
    ]);

  return {
    session,
    student,
    photo: photos.get(studentId) ?? null,
    fees: fees ?? [],
    payments: payments ?? [],
    discounts: discounts ?? [],
    kit: kit ?? [],
    /** One row per month, newest first. */
    attendance: joinSessions(attendance ?? []),
    /** Payment screenshots sent, newest first. */
    proofs: proofs ?? [],
    academyName: settings?.academy_name ?? BRAND_NAME,
  };
});
