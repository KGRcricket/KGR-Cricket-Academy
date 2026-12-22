"use client";

import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { LowStockBadge } from "@/components/status-badge";
import type { VStockItem } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";

const columns: ColumnDef<VStockItem, unknown>[] = [
  { accessorKey: "sku", header: "Code" },
  {
    accessorKey: "name",
    header: "Item",
    cell: ({ row }) => (
      <Link href={`/stock/${row.original.id}`} className="font-medium hover:underline">
        {row.original.name}
        {!row.original.active ? <span className="ml-1 text-xs font-normal text-muted-foreground">(inactive)</span> : null}
      </Link>
    ),
  },
  { accessorKey: "category", header: "Category" },
  {
    accessorKey: "balance",
    header: "In stock",
    cell: ({ row }) => (
      <span className={row.original.is_low_stock ? "font-semibold text-red-700 tabular-nums dark:text-red-400" : "tabular-nums"}>
        {row.original.balance} {row.original.unit}
      </span>
    ),
  },
  { accessorKey: "reorder_level", header: "Reorder at", cell: ({ getValue }) => <span className="tabular-nums">{getValue() as number}</span> },
  {
    accessorKey: "is_low_stock",
    header: "Status",
    cell: ({ row }) => <LowStockBadge low={row.original.is_low_stock} />,
  },
  {
    accessorKey: "cost_price",
    header: "Cost",
    cell: ({ row }) => (row.original.cost_price == null ? "—" : formatMoney(row.original.cost_price)),
  },
  {
    accessorKey: "sale_price",
    header: "Sale price",
    cell: ({ row }) => (row.original.sale_price == null ? "—" : formatMoney(row.original.sale_price)),
  },
];

export function StockTable({ items }: { items: VStockItem[] }) {
  return (
    <DataTable
      columns={columns}
      data={items}
      searchPlaceholder="Search item, code, category…"
      emptyMessage="No items found."
      rowClassName={(r) => (r.active ? undefined : "opacity-60")}
      toolbar={
        <ExportButtons
          rows={items.map((i) => ({ ...i, stock_value: Math.max(i.balance, 0) * Number(i.cost_price ?? 0) }))}
          filename="stock-items"
          sheetName="Stock"
          columns={[
            { key: "sku", label: "Code" },
            { key: "name", label: "Item" },
            { key: "category", label: "Category" },
            { key: "unit", label: "Unit" },
            { key: "balance", label: "In stock" },
            { key: "reorder_level", label: "Reorder level" },
            { key: "is_low_stock", label: "Low stock" },
            { key: "cost_price", label: "Cost price" },
            { key: "sale_price", label: "Sale price" },
            { key: "stock_value", label: "Stock value (cost)" },
            { key: "active", label: "Active" },
          ]}
        />
      }
    />
  );
}
