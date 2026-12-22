import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, ProfileRow } from "@/lib/database.types";

export type Session = { userId: string; email: string | null; profile: ProfileRow };

/** The signed-in user's profile (memoised per request). null if signed out or deactivated. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (!profile || !profile.active) return null;
  return { userId, email: (data.claims.email as string | undefined) ?? profile.email, profile };
});

// Students are below read-only: they only see their own portal (/portal).
const RANK: Record<AppRole, number> = { student: -1, viewer: 0, staff: 1, admin: 2 };

export function hasRole(session: Session | null, min: AppRole) {
  return !!session && RANK[session.profile.role] >= RANK[min];
}

/** For pages: redirect to /login if signed out, or to / if the role is too low. */
export async function requireRole(min: AppRole = "viewer"): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login?inactive=1");
  if (session.profile.role === "student") redirect("/portal");
  if (!hasRole(session, min)) redirect("/?denied=1");
  return session;
}

/** For server actions: throws instead of redirecting. */
export async function assertRole(min: AppRole): Promise<Session> {
  const session = await getSession();
  if (!session) throw new Error("You are signed out. Please sign in again.");
  if (!hasRole(session, min)) throw new Error("You don't have permission to do that.");
  return session;
}

/** For the student portal: the signed-in student's login, or redirect. */
export async function requireStudent(): Promise<Session & { studentId: string }> {
  const session = await getSession();
  if (!session) redirect("/login?inactive=1");
  if (session.profile.role !== "student" || !session.profile.student_id) redirect("/");
  return { ...session, studentId: session.profile.student_id };
}

/** Student logins use a hidden, never-emailed address built from the Student ID. */
export const STUDENT_LOGIN_DOMAIN = "students.invalid";
