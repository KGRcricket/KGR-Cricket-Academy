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
      <Link href={`/fees/receipt/${row.original.id}`} className="font-medium hover:underline">
        {row.original.receipt_no}
      </Link>
    ),
  },
  { accessorKey: "paid_on", header: "Date", cell: ({ row }) => formatDate(row.original.paid_on) },
  { accessorKey: "student_code", header: "ID" },
  {
    accessorKey: "student_name",
    header: "Name",
    cell: ({ row }) => (
      <Link href={`/students/${row.original.student_id}`} className="hover:underline">
        {row.original.student_name}
      </Link>
    ),
  },
  {
    accessorKey: "fee_month",
    header: "Fee month",
    cell: ({ row }) => (
      <Link href={`/fees/${row.original.fee_record_id}`} className="hover:underline">
        {formatMonth(row.original.fee_month)}
      </Link>
    ),
  },
  { accessorKey: "mode", header: "Mode", cell: ({ row }) => PAYMENT_MODE_LABEL[row.original.mode] ?? row.original.mode },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => (
      <span className={cn("tabular-nums", row.original.voided && "line-through")}>{formatMoney(row.original.amount)}</span>
    ),
  },
  { accessorKey: "reference", header: "Reference", cell: ({ row }) => row.original.reference ?? "—" },
  { accessorKey: "recorded_by_name", header: "Recorded by", cell: ({ row }) => row.original.recorded_by_name ?? "—" },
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
      searchPlaceholder="Search receipt, name, reference…"
      emptyMessage="No payments in this period."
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
            { key: "voided", label: "Void" },
            { key: "void_reason", label: "Void reason" },
          ]}
        />
      }
    />
  );
}
