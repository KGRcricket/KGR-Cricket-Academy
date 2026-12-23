import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { FilterBar } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { isSession, SESSION_LABEL, SESSIONS } from "@/lib/attendance";
import { hasRole, requireRole } from "@/lib/auth";
import { loadPhotoUrls } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";
import { StudentsTable } from "./students-table";

export const metadata: Metadata = { title: "Students" };

const FILTERS = [
  { key: "active", label: "Active" },
  { key: "inactive", label: "Inactive" },
  { key: "all", label: "All" },
] as const;

export default async function StudentsPage({ searchParams }: PageProps<"/students">) {
  const session = await requireRole("viewer");
  const sp = await searchParams;
  const status = FILTERS.some((f) => f.key === sp.status) ? (sp.status as string) : "active";
  const typeId = typeof sp.type === "string" ? Number(sp.type) : undefined;
  const group = isSession(sp.session) || sp.session === "none" ? sp.session : undefined;

  const supabase = await createClient();
  let query = supabase.from("v_students").select("*").order("full_name");
  if (status !== "all") query = query.eq("status", status as "active" | "inactive");
  if (typeId) query = query.eq("training_type_id", typeId);
  if (group === "none") query = query.is("session", null);
  else if (group) query = query.in("session", [group, "both"]);
  const [{ data: students, error }, { data: types }, photos, { data: unset, error: sessionError }] = await Promise.all([
    query,
    supabase.from("training_types").select("id, name").order("name"),
    loadPhotoUrls(),
    supabase.from("students").select("id").eq("status", "active").is("session", null),
  ]);
  const noSession = unset?.length ?? 0;

  const link = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const next = { status, type: typeId ? String(typeId) : undefined, session: group, ...patch };
    Object.entries(next).forEach(([k, v]) => v && params.set(k, v));
    return `/students?${params.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="Students"
        description="Find a student, call a parent, or see who owes fees."
        actions={
          hasRole(session, "staff") ? (
            <Link href="/students/new" className={buttonVariants()}>
              <PlusIcon /> Add student
            </Link>
          ) : null
        }
      />

      {hasRole(session, "staff") && noSession ? (
        <Alert className="mb-4">
          <AlertDescription>
            {noSession} active {noSession === 1 ? "student has" : "students have"} no session yet. Open the student, press Edit and choose Morning, Evening or both.
            <Link href="/students?session=none" className="flex min-h-11 w-fit items-center font-semibold text-primary underline underline-offset-4">
              Show them
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      {sessionError ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>Could not load the morning and evening sessions: {sessionError.message}</AlertDescription>
        </Alert>
      ) : null}

      <FilterBar
        filters={[
          { label: "Status", active: status, options: FILTERS.map((f) => ({ ...f, href: link({ status: f.key }) })) },
          {
            label: "Session",
            active: group ?? "",
            options: [
              { key: "", label: "All sessions", short: "Session", href: link({ session: undefined }) },
              ...SESSIONS.map((s) => ({ key: s, label: SESSION_LABEL[s], href: link({ session: s }) })),
              ...(noSession || group === "none" ? [{ key: "none", label: "No session yet", short: "Not set", href: link({ session: "none" }) }] : []),
            ],
          },
          {
            label: "Training",
            active: typeId ? String(typeId) : "",
            options: [
              { key: "", label: "All training", short: "Training", href: link({ type: undefined }) },
              ...(types ?? []).map((t) => ({ key: String(t.id), label: t.name, href: link({ type: String(t.id) }) })),
            ],
          },
        ]}
      />

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load students: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <StudentsTable students={(students ?? []).map((s) => ({ ...s, photo: photos.get(s.id) ?? null }))} />
      )}
    </>
  );
}
