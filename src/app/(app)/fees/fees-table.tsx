"use client";

import { useMemo } from "react";
import Link from "next/link";
import { MessageCircleIcon } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { FeeStatusBadge } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { VFeeRecord } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RecordPaymentDialog } from "./fee-dialogs";
import { feeReminderLink } from "./reminder";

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
    {
      id: "student",
      header: "Student",
      meta: { cardTitle: true },
      accessorFn: (f) => `${f.student_name} ${f.student_code}`,
      cell: ({ row }) => (
        <Link href={`/students/${row.original.student_id}`} className="font-semibold hover:underline">
          {row.original.student_name}
          <span className="block text-sm font-normal text-muted-foreground">{row.original.student_code}</span>
        </Link>
      ),
    },
    {
      accessorKey: "payable",
      header: "Fee",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatMoney(row.original.payable)}
          {Number(row.original.discount_amount) > 0 ? (
            <span className="block text-sm text-muted-foreground">after {formatMoney(row.original.discount_amount)} discount</span>
          ) : null}
        </span>
      ),
    },
    { accessorKey: "amount_paid", header: "Paid", cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.amount_paid)}</span> },
    {
      accessorKey: "outstanding",
      header: "Still due",
      cell: ({ row }) => {
        const f = row.original;
        const due = f.status !== "void" && Number(f.outstanding) > 0;
        return <span className={due ? "font-semibold text-red-700 tabular-nums" : "tabular-nums"}>{formatMoney(due ? f.outstanding : 0)}</span>;
      },
    },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <FeeStatusBadge status={row.original.status} /> },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => {
        const f = row.original;
        const open = f.status === "unpaid" || f.status === "partial";
        const reminder = feeReminderLink(f, academyName);
        return (
          <div className="flex items-center gap-2 @max-4xl/list:flex-wrap @4xl/list:justify-end">
            {canPay && open && Number(f.outstanding) > 0 ? (
              <RecordPaymentDialog
                fee={{ id: f.id, outstanding: Number(f.outstanding), fee_month: f.fee_month, student_name: f.student_name }}
                today={today}
                trigger={<Button size="sm">Take payment</Button>}
              />
            ) : null}
            <Link href={`/fees/${f.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Details
            </Link>
            {reminder ? (
              <a
                href={reminder}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline", size: "sm" })}
                aria-label={`Send WhatsApp reminder to ${f.guardian_name || f.student_name}`}
                title="WhatsApp reminder"
              >
                <MessageCircleIcon className="text-emerald-700" /> Remind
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
      searchPlaceholder="Search by name or ID"
      emptyMessage="No students in this list."
      listItem={(f) => {
        const due = f.status !== "void" && Number(f.outstanding) > 0;
        return {
          href: `/fees/${f.id}`,
          content: (
            <>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-base leading-tight font-semibold wrap-anywhere">{f.student_name}</span>
                <span className="block text-sm text-muted-foreground">{f.student_code}</span>
              </span>
              <span className="grid shrink-0 justify-items-end gap-1">
                <span className={cn("text-base font-semibold tabular-nums", due && "text-red-700")}>{due ? `${formatMoney(f.outstanding)} due` : formatMoney(f.payable)}</span>
                <FeeStatusBadge status={f.status} />
              </span>
            </>
          ),
        };
      }}
      rowClassName={(f) => (f.status === "void" ? "opacity-60" : undefined)}
      toolbar={
        <ExportButtons
          rows={fees}
          filename={`fees-${month}`}
          sheetName={`Fees ${month}`}
          columns={[
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Name" },
            { key: "guardian_name", label: "Parent/Guardian" },
            { key: "guardian_phone", label: "Phone" },
            { key: "training_type", label: "Training type" },
            { key: "fee_month", label: "Month" },
            { key: "base_fee", label: "Fee" },
            { key: "discount_amount", label: "Discount" },
            { key: "payable", label: "Fee to pay" },
            { key: "amount_paid", label: "Paid" },
            { key: "outstanding", label: "Still due" },
            { key: "due_date", label: "Due date" },
            { key: "status", label: "Status" },
            { key: "notes", label: "Notes" },
          ]}
        />
      }
    />
  );
}
