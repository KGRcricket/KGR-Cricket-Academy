import type { ZodError } from "zod";

/** Shape returned by every server action used with useActionState. */
export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Changes on every submit so the client can react (toast, close dialog). */
  at?: number;
};

export const initialActionState: ActionState = { ok: false };

export function success(message: string): ActionState {
  return { ok: true, message, at: Date.now() };
}

export function failure(message: string, fieldErrors?: ActionState["fieldErrors"]): ActionState {
  return { ok: false, message, fieldErrors, at: Date.now() };
}

export function fromZod(error: ZodError): ActionState {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return failure("Please fix the highlighted fields.", fieldErrors);
}

/**
 * Turn a Postgres / Supabase error into a message staff can understand.
 * Business-rule errors raised by our SQL functions are already readable.
 */
export function friendlyDbError(error: { message?: string; code?: string } | null | undefined): string {
  if (!error) return "Something went wrong.";
  const msg = error.message ?? "";
  if (error.code === "42501" || /row-level security|permission denied|Not allowed/i.test(msg)) {
    return "You don't have permission to do that.";
  }
  if (/Void the payments on this fee record first/i.test(msg)) return "Cancel the payments on this fee first.";
  if (/Voiding this entry would make stock negative/i.test(msg)) return "You can't cancel this: some of that stock has already gone out.";
  if (/last active admin/i.test(msg)) return "The academy must keep at least one active admin.";
  if (error.code === "23505" || /duplicate key/i.test(msg)) return "That record already exists.";
  if (error.code === "23514" || /violates check constraint/i.test(msg)) {
    if (/guardian_phone|alt_phone/.test(msg)) return "Please enter a valid phone number.";
    return "Some values are not allowed. Please check the form.";
  }
  if (/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(msg)) return "Can't reach the database. Check your internet connection.";
  return msg || "Something went wrong.";
}

/** FormData → plain object of trimmed strings ("" becomes undefined). */
export function formToObject(formData: FormData): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION")) continue;
    if (typeof value === "string") {
      const v = value.trim();
      out[key] = v === "" ? undefined : v;
    }
  }
  return out;
}
