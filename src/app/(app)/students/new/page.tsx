import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { createStudent } from "../actions";
import { StudentForm } from "../student-form";

export const metadata: Metadata = { title: "Add student" };

export default async function NewStudentPage() {
  await requireRole("staff");
  const supabase = await createClient();
  const { data: types } = await supabase.from("training_types").select("*").order("name");
  return (
    <>
      <BackLink href="/students">Students</BackLink>
      <PageHeader title="Add student" description="Fields marked * must be filled in. The student ID is given automatically." />
      <StudentForm action={createStudent} trainingTypes={types ?? []} today={todayISO()} />
    </>
  );
}
