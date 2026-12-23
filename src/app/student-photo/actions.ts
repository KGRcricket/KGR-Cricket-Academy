"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { failure, friendlyDbError, success, type ActionState } from "@/lib/actions";
import { getSession, hasRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 290_000; // the database takes 400,000 characters of base64

/** Whose photo to change: students always their own, staff the student they opened. */
async function targetStudent(formData: FormData): Promise<{ id: string } | { error: string }> {
  const session = await getSession();
  if (!session) return { error: "You are signed out. Please sign in again." };
  if (session.profile.role === "student" && session.profile.student_id) return { id: session.profile.student_id };
  if (!hasRole(session, "staff")) return { error: "You don't have permission to do that." };
  const id = z.uuid().safeParse(formData.get("student_id"));
  return id.success ? { id: id.data } : { error: "Unknown student." };
}

export async function saveStudentPhoto(formData: FormData): Promise<ActionState> {
  const target = await targetStudent(formData);
  if ("error" in target) return failure(target.error);

  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return failure("Please choose a photo.");
  if (photo.size > MAX_BYTES) return failure("This photo is too big. Please choose another one.");
  const bytes = Buffer.from(await photo.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return failure("This file is not a photo. Please choose another one.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_student_photo", { p_student_id: target.id, p_image: bytes.toString("base64") });
  if (error) return failure(friendlyDbError(error));
  revalidatePath("/", "layout");
  return success("Photo saved.");
}

export async function removeStudentPhoto(formData: FormData): Promise<ActionState> {
  const target = await targetStudent(formData);
  if ("error" in target) return failure(target.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_student_photo", { p_student_id: target.id });
  if (error) return failure(friendlyDbError(error));
  revalidatePath("/", "layout");
  return success("Photo removed.");
}
