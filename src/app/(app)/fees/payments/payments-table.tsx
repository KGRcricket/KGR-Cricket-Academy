"use client";

import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { VoidedBadge } from "@/components/status-badge";
import type { VPayment } from "@/lib/database.types";
import { formatDate, formatMoney, formatMonth, PAYMENT_MODE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

const columns: ColumnDef<VPayment, unknown>[] = [
  {
    accessorKey: "receipt_no",
    header: "Receipt",
    cell: ({ row }) => (
      <Link href={`/fees/receipt/${row.original.id}`} className="font-medium text-primary underline underline-offset-4">
        {row.original.receipt_no}
      </Link>
    ),
  },
  { accessorKey: "paid_on", header: "Date", cell: ({ row }) => formatDate(row.original.paid_on) },
  {
    id: "student",
    header: "Student",
    meta: { cardTitle: true },
    accessorFn: (p) => `${p.student_name} ${p.student_code}`,
    cell: ({ row }) => (
      <Link href={`/students/${row.original.student_id}`} className="font-semibold hover:underline">
        {row.original.student_name}
        <span className="block text-sm font-normal text-muted-foreground">{row.original.student_code}</span>
      </Link>
    ),
  },
  {
    accessorKey: "fee_month",
    header: "Fee for",
    cell: ({ row }) => (
      <Link href={`/fees/${row.original.fee_record_id}`} className="hover:underline">
        {formatMonth(row.original.fee_month)}
      </Link>
    ),
  },
  {
    id: "mode",
    header: "Paid by",
    accessorFn: (p) => `${PAYMENT_MODE_LABEL[p.mode] ?? p.mode} ${p.reference ?? ""}`,
    cell: ({ row }) => (
      <span>
        {PAYMENT_MODE_LABEL[row.original.mode] ?? row.original.mode}
        {row.original.reference ? <span className="block text-sm text-muted-foreground">{row.original.reference}</span> : null}
      </span>
    ),
  },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => (
      <span className={cn("tabular-nums", row.original.voided && "line-through")}>{formatMoney(row.original.amount)}</span>
    ),
  },
  {
    accessorKey: "voided",
    header: "",
    cell: ({ row }) =>
      row.original.voided ? (
        <span className="inline-flex items-center gap-2">
          <VoidedBadge />
          <span className="text-xs text-muted-foreground">{row.original.void_reason}</span>
        </span>
      ) : null,
  },
];

export function PaymentsTable({ payments, filename }: { payments: VPayment[]; filename: string }) {
  return (
    <DataTable
      columns={columns}
      data={payments}
      searchPlaceholder="Search by name or receipt no."
      emptyMessage="No payments between these dates."
      rowClassName={(p) => (p.voided ? "text-muted-foreground" : undefined)}
      toolbar={
        <ExportButtons
          rows={payments}
          filename={filename}
          sheetName="Payments"
          columns={[
            { key: "receipt_no", label: "Receipt no" },
            { key: "paid_on", label: "Date" },
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Name" },
            { key: "fee_month", label: "Fee month" },
            { key: "mode", label: "Mode" },
            { key: "amount", label: "Amount" },
            { key: "reference", label: "Reference" },
            { key: "recorded_by_name", label: "Recorded by" },
            { key: "notes", label: "Notes" },
            { key: "voided", label: "Cancelled" },
            { key: "void_reason", label: "Why cancelled" },
          ]}
        />
      }
    />
  );
}
