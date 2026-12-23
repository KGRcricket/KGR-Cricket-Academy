import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { hasRole, requireRole } from "@/lib/auth";
import { loadPhotoUrls } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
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

  const supabase = await createClient();
  let query = supabase.from("v_students").select("*").order("full_name");
  if (status !== "all") query = query.eq("status", status as "active" | "inactive");
  if (typeId) query = query.eq("training_type_id", typeId);
  const [{ data: students, error }, { data: types }, photos] = await Promise.all([
    query,
    supabase.from("training_types").select("id, name").order("name"),
    loadPhotoUrls(),
  ]);

  const link = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const next = { status, type: typeId ? String(typeId) : undefined, ...patch };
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

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={link({ status: f.key })}
            className={cn(buttonVariants({ variant: status === f.key ? "default" : "outline", size: "sm" }))}
          >
            {f.label}
          </Link>
        ))}
        <span className="mx-1 hidden w-px bg-border sm:block" />
        <Link href={link({ type: undefined })} className={buttonVariants({ variant: !typeId ? "secondary" : "ghost", size: "sm" })}>
          All training
        </Link>
        {(types ?? []).map((t) => (
          <Link
            key={t.id}
            href={link({ type: String(t.id) })}
            className={buttonVariants({ variant: typeId === t.id ? "secondary" : "ghost", size: "sm" })}
          >
            {t.name}
          </Link>
        ))}
      </div>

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
