"use client";

import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { StudentStatusBadge } from "@/components/status-badge";
import type { VStudent } from "@/lib/database.types";
import { formatDate, formatMoney } from "@/lib/format";

const columns: ColumnDef<VStudent, unknown>[] = [
  { accessorKey: "student_code", header: "ID" },
  {
    accessorKey: "full_name",
    header: "Name",
    cell: ({ row }) => (
      <Link href={`/students/${row.original.id}`} className="font-medium hover:underline">
        {row.original.full_name}
      </Link>
    ),
  },
  { accessorKey: "guardian_name", header: "Father / guardian" },
  { accessorKey: "guardian_phone", header: "Phone" },
  { accessorKey: "training_type", header: "Training" },
  { accessorKey: "monthly_fee", header: "Monthly fee", cell: ({ getValue }) => formatMoney(getValue() as number) },
  {
    accessorKey: "outstanding",
    header: "Outstanding",
    cell: ({ row }) => (
      <span className={row.original.outstanding > 0 ? "font-medium text-red-700 dark:text-red-400" : ""}>
        {formatMoney(row.original.outstanding)}
      </span>
    ),
  },
  { accessorKey: "join_date", header: "Joined", cell: ({ getValue }) => formatDate(getValue() as string) },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StudentStatusBadge status={row.original.status} /> },
];

export function StudentsTable({ students }: { students: VStudent[] }) {
  return (
    <DataTable
      columns={columns}
      data={students}
      searchPlaceholder="Search name, ID, phone…"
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
            { key: "guardian_name", label: "Father/Guardian" },
            { key: "guardian_phone", label: "Phone" },
            { key: "alt_phone", label: "Alternate phone" },
            { key: "training_type", label: "Training type" },
            { key: "monthly_fee", label: "Monthly fee" },
            { key: "outstanding", label: "Outstanding" },
            { key: "join_date", label: "Joining date" },
            { key: "status", label: "Status" },
          ]}
        />
      }
    />
  );
}
