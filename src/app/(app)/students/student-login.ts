import "server-only";
import { z } from "zod";
import { STUDENT_LOGIN_DOMAIN } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const loginPassword = z
  .string({ error: "Enter a password for the student" })
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer");

/** Login ID: 3–30 letters, digits, dot, dash or underscore (no spaces, no @). */
export const loginIdSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/, "Use 3–30 letters or numbers (you can also use . - _), no spaces");

/** Student logins use a hidden, never-emailed address built from the Login ID. */
export function studentLoginEmail(loginId: string) {
  return `${loginId.toLowerCase()}@${STUDENT_LOGIN_DOMAIN}`;
}

/** The Login ID shown to staff, from the stored login address. */
export function loginIdFromEmail(email: string | null | undefined) {
  if (!email || !email.endsWith(`@${STUDENT_LOGIN_DOMAIN}`)) return null;
  const id = email.slice(0, -(STUDENT_LOGIN_DOMAIN.length + 1));
  return /^stu-\d+$/.test(id) ? id.toUpperCase() : id;
}

/**
 * Create the auth user for a student. The student link goes in app_metadata,
 * which only the secret key can set; a database trigger turns it into a
 * 'student' profile that can see only that student's records.
 * Login ID defaults to the Student ID. Returns an error message, or null.
 */
export async function createStudentAuthUser(
  student: { id: string; student_code: string; full_name: string },
  password: string,
  loginId?: string | null,
) {
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return "Student logins need SUPABASE_SECRET_KEY in .env.local (see README).";
  }
  const id = loginId?.trim() || student.student_code;
  const { error } = await admin.auth.admin.createUser({
    email: studentLoginEmail(id),
    password,
    email_confirm: true,
    app_metadata: { student_id: student.id },
    user_metadata: { full_name: student.full_name },
  });
  if (!error) return null;
  if (/already (been )?registered|already exists/i.test(error.message)) {
    return `The Login ID "${id}" is already taken. Choose another one.`;
  }
  if (/database error/i.test(error.message)) {
    return "This student already has a login (or the student-login database update hasn't been run yet).";
  }
  return error.message || "Could not create the login.";
}
