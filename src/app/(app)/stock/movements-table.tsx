"use client";

import { useMemo } from "react";
import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { VoidDialog } from "@/components/form/void-dialog";
import { VoidedBadge } from "@/components/status-badge";
import type { VStockTransaction } from "@/lib/database.types";
import { formatDate, formatMoney, STOCK_TXN_LABEL } from "@/lib/format";
import { voidStockTxn } from "./actions";

function Party({ t }: { t: VStockTransaction }) {
  const parts: React.ReactNode[] = [];
  if (t.student_id) {
    parts.push(
      <Link key="s" href={`/students/${t.student_id}`} className="hover:underline">
        {t.student_name ?? "Student"}
        {t.student_code ? <span className="ml-1 text-xs text-muted-foreground">{t.student_code}</span> : null}
      </Link>,
    );
  }
  if (t.issued_to) parts.push(<span key="i">{t.issued_to}</span>);
  if (t.supplier) parts.push(<span key="p">{t.supplier}</span>);
  if (!parts.length) return <span className="text-muted-foreground">—</span>;
  return <span className="grid">{parts}</span>;
}

export function MovementsTable({
  movements,
  isAdmin,
  showItem = true,
  filename = "stock-movements",
}: {
  movements: VStockTransaction[];
  isAdmin: boolean;
  showItem?: boolean;
  filename?: string;
}) {
  const columns = useMemo<ColumnDef<VStockTransaction, unknown>[]>(() => {
    const cols: ColumnDef<VStockTransaction, unknown>[] = [
      { accessorKey: "txn_date", header: "Date", cell: ({ getValue }) => formatDate(getValue() as string) },
    ];
    if (showItem) {
      cols.push({
        accessorKey: "item_name",
        header: "Item",
        cell: ({ row }) => (
          <Link href={`/stock/${row.original.item_id}`} className="font-medium hover:underline">
            {row.original.item_name}
          </Link>
        ),
      });
    }
    cols.push(
      {
        accessorKey: "txn_type",
        header: "Type",
        cell: ({ row }) => STOCK_TXN_LABEL[row.original.txn_type] ?? row.original.txn_type,
      },
      {
        accessorKey: "qty_change",
        header: "Qty",
        cell: ({ row }) => {
          const q = row.original.qty_change;
          return (
            <span
              className={
                row.original.voided
                  ? "text-muted-foreground tabular-nums line-through"
                  : q > 0
                    ? "font-medium text-emerald-700 tabular-nums dark:text-emerald-400"
                    : "font-medium text-red-700 tabular-nums dark:text-red-400"
              }
            >
              {q > 0 ? "+" : "−"}
              {Math.abs(q)} {row.original.unit}
            </span>
          );
        },
      },
      {
        accessorKey: "unit_price",
        header: "Unit price",
        cell: ({ row }) => (row.original.unit_price == null ? "—" : formatMoney(row.original.unit_price)),
      },
      {
        id: "party",
        header: "Student / to / from",
        accessorFn: (t) => [t.student_name, t.student_code, t.issued_to, t.supplier].filter(Boolean).join(" "),
        cell: ({ row }) => <Party t={row.original} />,
      },
      { accessorKey: "reference", header: "Ref.", cell: ({ getValue }) => (getValue() as string | null) || "—" },
      {
        accessorKey: "notes",
        header: "Notes",
        cell: ({ row }) =>
          row.original.notes ? (
            <span className="block max-w-48 truncate" title={row.original.notes}>
              {row.original.notes}
            </span>
          ) : (
            "—"
          ),
      },
      {
        accessorKey: "created_at",
        header: "Recorded",
        cell: ({ getValue }) => <span className="text-xs text-muted-foreground">{formatDate(getValue() as string)}</span>,
      },
      {
        accessorKey: "voided",
        header: "",
        enableGlobalFilter: false,
        cell: ({ row }) => {
          const t = row.original;
          if (t.voided) {
            return (
              <span title={t.void_reason ?? undefined} className="inline-flex flex-col gap-0.5">
                <VoidedBadge />
                {t.void_reason ? (
                  <span className="block max-w-40 truncate text-xs text-muted-foreground">{t.void_reason}</span>
                ) : null}
              </span>
            );
          }
          return isAdmin ? (
            <VoidDialog
              id={t.id}
              action={voidStockTxn}
              title="Void this stock entry?"
              description="It stays in the history but no longer counts towards the balance. This cannot be undone."
            />
          ) : null;
        },
      },
    );
    return cols;
  }, [isAdmin, showItem]);

  const exportRows = useMemo(
    () =>
      movements.map((t) => ({
        txn_date: t.txn_date,
        sku: t.sku,
        item_name: t.item_name,
        type: STOCK_TXN_LABEL[t.txn_type] ?? t.txn_type,
        qty_change: t.qty_change,
        unit: t.unit,
        unit_price: t.unit_price,
        student_code: t.student_code ?? "",
        student_name: t.student_name ?? "",
        issued_to: t.issued_to ?? "",
        supplier: t.supplier ?? "",
        reference: t.reference ?? "",
        notes: t.notes ?? "",
        recorded_at: formatDate(t.created_at),
        voided: t.voided ? "Yes" : "",
        void_reason: t.void_reason ?? "",
      })),
    [movements],
  );

  return (
    <DataTable
      columns={columns}
      data={movements}
      searchPlaceholder="Search item, student, notes…"
      emptyMessage="No stock movements."
      rowClassName={(t) => (t.voided ? "opacity-60" : undefined)}
      toolbar={
        <ExportButtons
          rows={exportRows}
          filename={filename}
          sheetName="Movements"
          columns={[
            { key: "txn_date", label: "Date" },
            { key: "sku", label: "Item code" },
            { key: "item_name", label: "Item" },
            { key: "type", label: "Type" },
            { key: "qty_change", label: "Qty change" },
            { key: "unit", label: "Unit" },
            { key: "unit_price", label: "Unit price" },
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "issued_to", label: "Issued to" },
            { key: "supplier", label: "Supplier" },
            { key: "reference", label: "Reference" },
            { key: "notes", label: "Notes" },
            { key: "recorded_at", label: "Recorded at" },
            { key: "voided", label: "Voided" },
            { key: "void_reason", label: "Void reason" },
          ]}
        />
      }
    />
  );
}
