"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_LOGIN_DOMAIN } from "@/lib/auth";
import { failure, formToObject, type ActionState } from "@/lib/actions";

const schema = z.object({
  // A staff email, or a student Login ID such as STU-0002.
  email: z.string().min(1, "Enter your email or Login ID"),
  password: z.string().min(1, "Enter your password"),
  next: z.string().optional(),
});

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = schema.safeParse(formToObject(formData));
  if (!parsed.success) return failure("Enter your email or Login ID, and your password.");

  const supabase = await createClient();
  const id = parsed.data.email.trim();
  // No "@" means a student Login ID (e.g. STU-0002 or rahul2026).
  const email = id.includes("@") ? id.toLowerCase() : `${id.toLowerCase()}@${STUDENT_LOGIN_DOMAIN}`;
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });
  if (error) return failure("Wrong email / Login ID or password.");

  // Only allow same-site relative redirects.
  const next = parsed.data.next;
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
