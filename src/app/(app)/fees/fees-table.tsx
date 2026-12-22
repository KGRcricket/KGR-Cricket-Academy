"use client";

import { useMemo } from "react";
import Link from "next/link";
import { MessageCircleIcon } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { FeeStatusBadge } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { VFeeRecord } from "@/lib/database.types";
import { formatDate, formatMoney, formatMonth, phoneForWhatsApp } from "@/lib/format";
import { RecordPaymentDialog } from "./fee-dialogs";

function reminderLink(fee: VFeeRecord, academyName: string) {
  const text =
    `Namaste ${fee.guardian_name || ""}, this is a gentle reminder from ${academyName}. ` +
    `The fee of ${formatMoney(fee.outstanding)} for ${fee.student_name} for ${formatMonth(fee.fee_month)} is pending. ` +
    `Please pay at your earliest convenience. Kindly ignore if already paid. Thank you!`;
  return `https://wa.me/${phoneForWhatsApp(fee.guardian_phone)}?text=${encodeURIComponent(text)}`;
}

function buildColumns({
  canPay,
  today,
  academyName,
}: {
  canPay: boolean;
  today: string;
  academyName: string;
}): ColumnDef<VFeeRecord, unknown>[] {
  return [
    { accessorKey: "student_code", header: "ID" },
    {
      accessorKey: "student_name",
      header: "Name",
      cell: ({ row }) => (
        <Link href={`/students/${row.original.student_id}`} className="font-medium hover:underline">
          {row.original.student_name}
        </Link>
      ),
    },
    { accessorKey: "training_type", header: "Training" },
    { accessorKey: "base_fee", header: "Fee", cell: ({ row }) => formatMoney(row.original.base_fee) },
    {
      accessorKey: "discount_amount",
      header: "Discount",
      cell: ({ row }) => (Number(row.original.discount_amount) > 0 ? formatMoney(row.original.discount_amount) : "—"),
    },
    { accessorKey: "payable", header: "Payable", cell: ({ row }) => formatMoney(row.original.payable) },
    { accessorKey: "amount_paid", header: "Paid", cell: ({ row }) => formatMoney(row.original.amount_paid) },
    {
      accessorKey: "outstanding",
      header: "Balance",
      cell: ({ row }) => {
        const f = row.original;
        const due = f.status !== "void" && Number(f.outstanding) > 0;
        return <span className={due ? "font-medium text-red-700 dark:text-red-400" : ""}>{formatMoney(due ? f.outstanding : 0)}</span>;
      },
    },
    { accessorKey: "due_date", header: "Due date", cell: ({ row }) => formatDate(row.original.due_date) },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <FeeStatusBadge status={row.original.status} /> },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => {
        const f = row.original;
        const open = f.status === "unpaid" || f.status === "partial";
        return (
          <div className="flex items-center justify-end gap-1">
            {canPay && open && Number(f.outstanding) > 0 ? (
              <RecordPaymentDialog
                fee={{ id: f.id, outstanding: Number(f.outstanding), fee_month: f.fee_month, student_name: f.student_name }}
                today={today}
                trigger={<Button size="sm">Pay</Button>}
              />
            ) : null}
            <Link href={`/fees/${f.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              View
            </Link>
            {open && f.guardian_phone ? (
              <a
                href={reminderLink(f, academyName)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                aria-label={`Send WhatsApp reminder to ${f.guardian_name || f.student_name}`}
                title="WhatsApp reminder"
              >
                <MessageCircleIcon className="text-emerald-600" />
              </a>
            ) : null}
          </div>
        );
      },
    },
  ];
}

export function FeesTable({
  fees,
  canPay,
  today,
  academyName,
  month,
}: {
  fees: VFeeRecord[];
  canPay: boolean;
  today: string;
  academyName: string;
  month: string;
}) {
  const columns = useMemo(() => buildColumns({ canPay, today, academyName }), [canPay, today, academyName]);
  return (
    <DataTable
      columns={columns}
      data={fees}
      searchPlaceholder="Search name, ID…"
      emptyMessage="No fee records for this month."
      rowClassName={(f) => (f.status === "void" ? "opacity-60" : undefined)}
      toolbar={
        <ExportButtons
          rows={fees}
          filename={`fees-${month}`}
          sheetName={`Fees ${month}`}
          columns={[
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Name" },
            { key: "guardian_name", label: "Father/Guardian" },
            { key: "guardian_phone", label: "Phone" },
            { key: "training_type", label: "Training type" },
            { key: "fee_month", label: "Month" },
            { key: "base_fee", label: "Fee" },
            { key: "discount_amount", label: "Discount" },
            { key: "payable", label: "Payable" },
            { key: "amount_paid", label: "Paid" },
            { key: "outstanding", label: "Balance" },
            { key: "due_date", label: "Due date" },
            { key: "status", label: "Status" },
            { key: "notes", label: "Notes" },
          ]}
        />
      }
    />
  );
}
