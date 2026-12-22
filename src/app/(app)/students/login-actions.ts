"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { failure, formToObject, friendlyDbError, fromZod, success, type ActionState } from "@/lib/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createStudentAuthUser, loginIdSchema, loginPassword } from "./student-login";

const withPassword = z.object({ id: z.uuid(), password: loginPassword });
const createSchema = withPassword.extend({ login_id: loginIdSchema.optional() });

async function staffOnly(): Promise<ActionState | null> {
  try {
    await assertRole("staff");
    return null;
  } catch (e) {
    return failure((e as Error).message);
  }
}

export async function createStudentLogin(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await staffOnly();
  if (denied) return denied;
  const parsed = createSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select("id, student_code, full_name")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!student) return failure("Student not found.");

  const loginId = parsed.data.login_id || student.student_code;
  const err = await createStudentAuthUser(student, parsed.data.password, loginId);
  if (err) return failure(err, /taken/.test(err) ? { login_id: [err] } : undefined);
  revalidatePath(`/students/${student.id}`);
  return success(`Login created. ${student.full_name} signs in with Login ID ${loginId} and this password.`);
}

export async function resetStudentPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await staffOnly();
  if (denied) return denied;
  const parsed = withPassword.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  // Look the login up with the staff member's own session, and only ever touch
  // a STUDENT login — staff must never be able to reset an admin's password.
  const supabase = await createClient();
  const { data: login } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("student_id", parsed.data.id)
    .maybeSingle();
  if (!login || login.role !== "student") return failure("This student has no login yet.");

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return failure("Resetting passwords needs SUPABASE_SECRET_KEY in .env.local.");
  }
  const { error } = await admin.auth.admin.updateUserById(login.id, { password: parsed.data.password });
  if (error) return failure(error.message || "Could not change the password.");
  return success("Password changed. Give the new password to the student or parent.");
}

export async function setStudentLoginActive(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await staffOnly();
  if (denied) return denied;
  const parsed = z
    .object({ id: z.uuid(), active: z.enum(["true", "false"]) })
    .safeParse(formToObject(formData));
  if (!parsed.success) return failure("Invalid request.");

  const supabase = await createClient();
  const active = parsed.data.active === "true";
  const { error } = await supabase.rpc("set_student_login_active", { p_student_id: parsed.data.id, p_active: active });
  if (error) return failure(friendlyDbError(error));
  revalidatePath(`/students/${parsed.data.id}`);
  return success(active ? "Login switched on." : "Login switched off. The student can no longer sign in.");
}
