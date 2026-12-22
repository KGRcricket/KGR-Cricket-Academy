import type { Metadata } from "next";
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
      <PageHeader title="Add student" description="A student ID is generated automatically." />
      <StudentForm action={createStudent} trainingTypes={types ?? []} today={todayISO()} />
    </>
  );
}
