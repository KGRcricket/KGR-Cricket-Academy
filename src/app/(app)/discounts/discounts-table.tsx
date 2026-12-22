"use client";

import { useMemo } from "react";
import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { DiscountStatusBadge } from "@/components/status-badge";
import type { VDiscount } from "@/lib/database.types";
import { formatDate } from "@/lib/format";
import { CancelDiscountDialog, DecideDiscountDialog } from "./discount-dialogs";
import { discountValueLabel, monthRangeLabel } from "./format";

export function DiscountsTable({ discounts, isAdmin }: { discounts: VDiscount[]; isAdmin: boolean }) {
  const columns = useMemo<ColumnDef<VDiscount, unknown>[]>(() => {
    const cols: ColumnDef<VDiscount, unknown>[] = [
      {
        accessorKey: "student_name",
        header: "Student",
        cell: ({ row }) => (
          <Link href={`/students/${row.original.student_id}`} className="font-medium hover:underline">
            {row.original.student_name}
            <span className="block text-xs font-normal text-muted-foreground">{row.original.student_code}</span>
          </Link>
        ),
      },
      {
        accessorKey: "value",
        header: "Discount",
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {discountValueLabel(row.original.discount_type, row.original.value)}
          </span>
        ),
      },
      {
        accessorKey: "from_month",
        header: "Months",
        cell: ({ row }) => monthRangeLabel(row.original.from_month, row.original.to_month),
      },
      {
        accessorKey: "reason",
        header: "Reason",
        cell: ({ row }) => (
          <span className="block max-w-56 truncate" title={row.original.reason}>
            {row.original.reason}
          </span>
        ),
      },
      {
        accessorKey: "requested_at",
        header: "Requested",
        cell: ({ row }) => (
          <span>
            {row.original.requested_by_name || "—"}
            <span className="block text-xs text-muted-foreground">{formatDate(row.original.requested_at)}</span>
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <DiscountStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "decided_by_name",
        header: "Decision",
        cell: ({ row }) =>
          row.original.decided_at ? (
            <span>
              {row.original.decided_by_name || "—"}
              <span className="block text-xs text-muted-foreground">{formatDate(row.original.decided_at)}</span>
              {row.original.decision_note ? (
                <span className="block max-w-56 truncate text-xs" title={row.original.decision_note}>
                  {row.original.decision_note}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
    ];

    if (isAdmin) {
      cols.push({
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const d = row.original;
          if (d.status !== "pending" && d.status !== "approved") return null;
          const summary = `${discountValueLabel(d.discount_type, d.value)} off for ${d.student_name}, ${monthRangeLabel(d.from_month, d.to_month)}`;
          return (
            <div className="flex justify-end gap-1">
              {d.status === "pending" ? (
                <>
                  <DecideDiscountDialog id={d.id} approve summary={summary} />
                  <DecideDiscountDialog id={d.id} approve={false} summary={summary} />
                </>
              ) : null}
              <CancelDiscountDialog id={d.id} />
            </div>
          );
        },
      });
    }
    return cols;
  }, [isAdmin]);

  const exportRows = useMemo(
    () =>
      discounts.map((d) => ({
        student_code: d.student_code,
        student_name: d.student_name,
        discount_type: d.discount_type === "percent" ? "Percent" : "Fixed",
        value: d.value,
        from_month: d.from_month.slice(0, 7),
        to_month: d.to_month.slice(0, 7),
        reason: d.reason,
        status: d.status,
        requested_by: d.requested_by_name ?? "",
        requested_at: formatDate(d.requested_at),
        decided_by: d.decided_by_name ?? "",
        decided_at: d.decided_at ? formatDate(d.decided_at) : "",
        decision_note: d.decision_note ?? "",
      })),
    [discounts],
  );

  return (
    <DataTable
      columns={columns}
      data={discounts}
      searchPlaceholder="Search student, reason…"
      emptyMessage="No discounts here."
      toolbar={
        <ExportButtons
          rows={exportRows}
          filename="discounts"
          sheetName="Discounts"
          columns={[
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "discount_type", label: "Type" },
            { key: "value", label: "Value" },
            { key: "from_month", label: "From month" },
            { key: "to_month", label: "To month" },
            { key: "reason", label: "Reason" },
            { key: "status", label: "Status" },
            { key: "requested_by", label: "Requested by" },
            { key: "requested_at", label: "Requested at" },
            { key: "decided_by", label: "Decided by" },
            { key: "decided_at", label: "Decided at" },
            { key: "decision_note", label: "Decision note" },
          ]}
        />
      }
    />
  );
}
