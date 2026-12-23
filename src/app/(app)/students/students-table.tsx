"use client";

import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { StudentStatusBadge } from "@/components/status-badge";
import { StudentAvatar } from "@/components/student-avatar";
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
        <ChevronRightIcon className="ml-auto size-5 shrink-0 text-muted-foreground @4xl/list:hidden" />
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
  { accessorKey: "training_type", header: "Training" },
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
      openByCard
      searchPlaceholder="Search by name, ID or phone"
      emptyMessage="No students found."
      toolbar={
        <ExportButtons
          rows={students}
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
