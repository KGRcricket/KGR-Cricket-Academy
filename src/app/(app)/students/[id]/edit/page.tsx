import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { updateStudent } from "../../actions";
import { StudentForm } from "../../student-form";

export const metadata: Metadata = { title: "Edit student" };

export default async function EditStudentPage({ params }: PageProps<"/students/[id]/edit">) {
  await requireRole("staff");
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: student }, { data: types }] = await Promise.all([
    supabase.from("students").select("*").eq("id", id).maybeSingle(),
    supabase.from("training_types").select("*").order("name"),
  ]);
  if (!student) notFound();

  return (
    <>
      <BackLink href={`/students/${student.id}`}>{student.full_name}</BackLink>
      <PageHeader
        title={`Edit ${student.full_name}`}
        description={`${student.student_code} · Changing the training type or custom fee affects future months only.`}
      />
      <StudentForm action={updateStudent} trainingTypes={types ?? []} student={student} today={todayISO()} />
    </>
  );
}
