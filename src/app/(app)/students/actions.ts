"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { failure, formToObject, friendlyDbError, fromZod, success, type ActionState } from "@/lib/actions";
import { studentSchema } from "./schema";
import { createStudentAuthUser, loginIdSchema, loginPassword } from "./student-login";

function toRow(d: z.infer<typeof studentSchema>) {
  return {
    full_name: d.full_name,
    date_of_birth: d.date_of_birth ?? null,
    guardian_name: d.guardian_name,
    guardian_phone: d.guardian_phone,
    alt_phone: d.alt_phone ?? null,
    email: d.email ?? null,
    address: d.address ?? null,
    training_type_id: d.training_type_id,
    session: d.session,
    fee_override: d.fee_override ?? null,
    join_date: d.join_date,
    status: d.status,
    guardian_consent: d.guardian_consent === "on",
    notes: d.notes ?? null,
  };
}

export async function createStudent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = studentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  // Optional student login: filled-in password = create a login.
  const password = String(formData.get("login_password") ?? "");
  const rawLoginId = String(formData.get("login_id") ?? "").trim();
  const wantsLogin = password.length > 0;
  if (!wantsLogin && rawLoginId) {
    return failure("Please fix the highlighted fields.", { login_password: ["Enter a password to create the login (or clear the Login ID)."] });
  }
  if (wantsLogin) {
    const errors: Record<string, string[]> = {};
    const pw = loginPassword.safeParse(password);
    if (!pw.success) errors.login_password = pw.error.issues.map((i) => i.message);
    if (rawLoginId) {
      const lid = loginIdSchema.safeParse(rawLoginId);
      if (!lid.success) errors.login_id = lid.error.issues.map((i) => i.message);
    }
    if (Object.keys(errors).length) return failure("Please fix the highlighted fields.", errors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .insert(toRow(parsed.data))
    .select("id, student_code, full_name")
    .single();
  if (error) return failure(friendlyDbError(error));

  let loginError: string | null = null;
  if (wantsLogin) loginError = await createStudentAuthUser(data, password, rawLoginId || null);

  revalidatePath("/students");
  const params = new URLSearchParams({ created: "1" });
  if (wantsLogin) params.set(loginError ? "login_error" : "login", loginError ?? "1");
  redirect(`/students/${data.id}?${params.toString()}`);
}

export async function updateStudent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return failure("Unknown student.");
  const parsed = studentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.from("students").update(toRow(parsed.data)).eq("id", id.data);
  if (error) return failure(friendlyDbError(error));

  revalidatePath("/students");
  revalidatePath(`/students/${id.data}`);
  redirect(`/students/${id.data}?updated=1`);
}

export async function setStudentStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = z
    .object({ id: z.uuid(), status: z.enum(["active", "inactive"]) })
    .safeParse(formToObject(formData));
  if (!parsed.success) return failure("Invalid request.");

  const supabase = await createClient();
  const { error } = await supabase.from("students").update({ status: parsed.data.status }).eq("id", parsed.data.id);
  if (error) return failure(friendlyDbError(error));

  revalidatePath("/students");
  revalidatePath(`/students/${parsed.data.id}`);
  return success(parsed.data.status === "active" ? "Student re-activated." : "Student marked inactive.");
}
