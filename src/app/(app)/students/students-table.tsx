"use client";

import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { StudentStatusBadge } from "@/components/status-badge";
import { StudentAvatar } from "@/components/student-avatar";
import { sessionLabel } from "@/lib/attendance";
import type { VStudent } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";

type Row = VStudent & { photo: string | null };

const columns: ColumnDef<Row, unknown>[] = [
  {
    id: "student",
    header: "Student",
    meta: { cardTitle: true },
    accessorFn: (s) => `${s.full_name} ${s.student_code}`,
    cell: ({ row }) => (
      <Link href={`/students/${row.original.id}`} className="flex items-center gap-3 font-semibold hover:underline">
        <StudentAvatar name={row.original.full_name} photo={row.original.photo} />
        <span className="min-w-0">
          {row.original.full_name}
          <span className="block text-sm font-normal text-muted-foreground">{row.original.student_code}</span>
        </span>
      </Link>
    ),
  },
  {
    id: "parent",
    header: "Parent / guardian", meta: { wrap: true },
    accessorFn: (s) => `${s.guardian_name} ${s.guardian_phone} ${s.alt_phone ?? ""}`,
    cell: ({ row }) => (
      <span>
        {row.original.guardian_name}
        <a href={`tel:${row.original.guardian_phone.replace(/\s/g, "")}`} className="block text-sm text-primary underline underline-offset-4">
          {row.original.guardian_phone}
        </a>
      </span>
    ),
  },
  {
    id: "training",
    header: "Training",
    accessorFn: (s) => `${s.training_type} ${sessionLabel(s.session)}`,
    cell: ({ row }) => (
      <span>
        {row.original.training_type}
        <span className="block text-sm text-muted-foreground">{sessionLabel(row.original.session)}</span>
      </span>
    ),
  },
  {
    accessorKey: "outstanding",
    header: "Fees due",
    cell: ({ row }) =>
      row.original.outstanding > 0 ? (
        <span className="font-semibold text-red-700 tabular-nums">{formatMoney(row.original.outstanding)}</span>
      ) : (
        <span className="text-emerald-700">All paid</span>
      ),
  },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StudentStatusBadge status={row.original.status} /> },
];

export function StudentsTable({ students }: { students: Row[] }) {
  return (
    <DataTable
      columns={columns}
      data={students}
      listItem={(s) => ({
        href: `/students/${s.id}`,
        content: (
          <>
            <StudentAvatar name={s.full_name} photo={s.photo} />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-base leading-tight font-semibold wrap-anywhere">{s.full_name}</span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
                {s.student_code} <StudentStatusBadge status={s.status} className="px-1.5" />
              </span>
            </span>
            <span className="shrink-0 text-right text-sm">
              {s.outstanding > 0 ? (
                <span className="font-semibold text-red-700 tabular-nums">{formatMoney(s.outstanding)} due</span>
              ) : (
                <span className="text-emerald-700">All paid</span>
              )}
              <span className="mt-0.5 block text-muted-foreground">{s.session ? sessionLabel(s.session) : "No session"}</span>
            </span>
          </>
        ),
      })}
      searchPlaceholder="Search by name, ID or phone"
      emptyMessage="No students found."
      toolbar={
        <ExportButtons
          rows={students.map((s) => ({ ...s, session: sessionLabel(s.session) }))}
          filename="students"
          sheetName="Students"
          columns={[
            { key: "student_code", label: "Student ID" },
            { key: "full_name", label: "Name" },
            { key: "date_of_birth", label: "Date of birth" },
            { key: "guardian_name", label: "Parent/Guardian" },
            { key: "guardian_phone", label: "Phone" },
            { key: "alt_phone", label: "Alternate phone" },
            { key: "training_type", label: "Training type" },
            { key: "session", label: "Session" },
            { key: "monthly_fee", label: "Monthly fee" },
            { key: "outstanding", label: "Fees due" },
            { key: "join_date", label: "Joining date" },
            { key: "status", label: "Status" },
          ]}
        />
      }
    />
  );
}
