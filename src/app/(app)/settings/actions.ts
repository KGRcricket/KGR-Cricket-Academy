"use server";

import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { failure, formToObject, friendlyDbError, fromZod, success, type ActionState } from "@/lib/actions";
import { academySchema, createUserSchema, resetPasswordSchema, trainingTypeSchema, updateUserSchema } from "./schema";

async function adminOnly(): Promise<{ userId: string } | ActionState> {
  try {
    const session = await assertRole("admin");
    return { userId: session.userId };
  } catch (e) {
    return failure((e as Error).message);
  }
}
const denied = (r: { userId: string } | ActionState): r is ActionState => !("userId" in r);

function settingsError(error: { message?: string; code?: string }) {
  if (/last active admin/i.test(error.message ?? "")) {
    return "You can't remove the last active admin. Make another user an admin first.";
  }
  if (/training_types_name_key/i.test(error.message ?? "") || error.code === "23505") {
    return "A training type with that name already exists.";
  }
  return friendlyDbError(error);
}

// ---------------------------------------------------------------------------
// Academy
// ---------------------------------------------------------------------------
export async function updateAcademySettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await adminOnly();
  if (denied(auth)) return auth;
  const parsed = academySchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.from("academy_settings").update(parsed.data).eq("id", true).select("id");
  if (error) return failure(settingsError(error));
  if (!data?.length) return failure("Settings were not saved. Please refresh and try again.");

  revalidatePath("/", "layout");
  return success("Academy settings updated.");
}

// ---------------------------------------------------------------------------
// Training types
// ---------------------------------------------------------------------------
export async function saveTrainingType(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await adminOnly();
  if (denied(auth)) return auth;
  const parsed = trainingTypeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);
  const { id, name, monthly_fee, description } = parsed.data;
  const row = { name, monthly_fee, description: description ?? null, active: parsed.data.active === "on" };

  const supabase = await createClient();
  if (id) {
    const { data, error } = await supabase.from("training_types").update(row).eq("id", id).select("id");
    if (error) return failure(settingsError(error));
    if (!data?.length) return failure("Training type not found.");
  } else {
    const { error } = await supabase.from("training_types").insert(row);
    if (error) return failure(settingsError(error));
  }

  revalidatePath("/settings");
  revalidatePath("/students");
  return success(id ? `${name} updated.` : `${name} added.`);
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------
export async function updateUser(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await adminOnly();
  if (denied(auth)) return auth;
  const parsed = updateUserSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);
  const { id, role } = parsed.data;
  const active = parsed.data.active === "true";

  if (id === auth.userId && !active) {
    return failure("You can't deactivate your own account. Ask another admin to do it.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").update({ role, active }).eq("id", id).select("id");
  if (error) return failure(settingsError(error));
  if (!data?.length) return failure("User not found.");

  revalidatePath("/settings");
  return success("User updated.");
}

export async function createUser(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await adminOnly();
  if (denied(auth)) return auth;
  const parsed = createUserSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);
  const { email, full_name, role, password } = parsed.data;

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return failure("Adding users needs SUPABASE_SECRET_KEY on the server. See the note on the Settings page.");
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
  });
  if (error || !data.user) {
    if (/already (been )?registered|already exists/i.test(error?.message ?? "")) {
      return failure("A user with this email already exists.", { email: ["This email is already in use"] });
    }
    if (/password/i.test(error?.message ?? "")) {
      return failure(error?.message ?? "That password is not allowed.", { password: [error?.message ?? "Not allowed"] });
    }
    return failure(friendlyDbError(error));
  }

  // The sign-up trigger creates the profile as 'viewer'; set the chosen role and name.
  // Use the admin's own session (not the service key) so the audit log records who did it.
  const supabase = await createClient();
  const { error: profileError } = await supabase.from("profiles").update({ role, full_name }).eq("id", data.user.id);
  revalidatePath("/settings");
  if (profileError) {
    return failure(`The login was created, but the role could not be set (${settingsError(profileError)}). Use Edit to set it.`);
  }
  return success(`${full_name} can now sign in with ${email}. Share the temporary password privately.`);
}

export async function resetUserPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await adminOnly();
  if (denied(auth)) return auth;
  const parsed = resetPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return failure("Resetting passwords needs SUPABASE_SECRET_KEY on the server. See the note on the Settings page.");
  }

  const { error } = await admin.auth.admin.updateUserById(parsed.data.id, { password: parsed.data.password });
  if (error) {
    if (/password/i.test(error.message)) return failure(error.message, { password: [error.message] });
    return failure(friendlyDbError(error));
  }
  return success("Password changed. Share the new password privately.");
}
