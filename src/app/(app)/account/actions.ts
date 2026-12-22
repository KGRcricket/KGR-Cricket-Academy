"use server";

import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { failure, formToObject, friendlyDbError, fromZod, success, type ActionState } from "@/lib/actions";

const passwordSchema = z
  .object({
    password: z.string({ error: "Enter a new password" }).min(8, "Use at least 8 characters").max(72, "Use 72 characters or fewer"),
    confirm: z.string({ error: "Type the new password again" }),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "The two passwords don't match" });

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("student"); // any signed-in, active user (students included)
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = passwordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (/should be different|same.*password/i.test(error.message)) {
      return failure("That is your current password. Choose a new one.", { password: ["Choose a different password"] });
    }
    if (/reauthenticat|recent/i.test(error.message)) {
      return failure("For safety, please sign out, sign in again, and then change your password.");
    }
    if (/password/i.test(error.message)) return failure(error.message, { password: [error.message] });
    return failure(friendlyDbError(error));
  }
  return success("Password changed. Use the new password next time you sign in.");
}
