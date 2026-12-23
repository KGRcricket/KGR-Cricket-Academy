"use client";

import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons, type ExportColumn } from "@/components/export-buttons";
import { DiscountStatusBadge, FeeStatusBadge, StudentStatusBadge } from "@/components/status-badge";
import type { VDiscount, VFeeRecord, VPayment, VStockItem, VStockTransaction, VStudent } from "@/lib/database.types";
import { formatDate, formatMoney, formatMonth, PAYMENT_MODE_LABEL, STOCK_TXN_LABEL } from "@/lib/format";

/** Flat rows for CSV/Excel: readable labels, numbers kept as numbers. */
type ExportRow = Record<string, string | number | null>;

const money = (v: unknown) => formatMoney(v as number);
const right = (content: React.ReactNode) => <div className="text-right tabular-nums">{content}</div>;
const FEE_STATUS_LABEL: Record<string, string> = { paid: "Paid", partial: "Part paid", unpaid: "Not paid", void: "Cancelled" };

function StudentLink({ id, name }: { id: string; name: string }) {
  return (
    <Link href={`/students/${id}`} className="font-medium hover:underline">
      {name}
    </Link>
  );
}

function Export({ rows, columns, filename, sheetName }: { rows: ExportRow[]; columns: ExportColumn<ExportRow>[]; filename: string; sheetName: string }) {
  return <ExportButtons rows={rows} columns={columns} filename={filename} sheetName={sheetName} />;
}

// ---------------------------------------------------------------------------
// Monthly fees
// ---------------------------------------------------------------------------
export type FeeTotals = { base_fee: number; discount_amount: number; payable: number; amount_paid: number; outstanding: number };

const feeColumns: ColumnDef<VFeeRecord, unknown>[] = [
  { accessorKey: "student_code", header: "ID" },
  { accessorKey: "student_name", header: "Student", meta: { cardTitle: true }, cell: ({ row }) => <StudentLink id={row.original.student_id} name={row.original.student_name} /> },
  { accessorKey: "training_type", header: "Training" },
  { accessorKey: "base_fee", header: "Fee", cell: ({ getValue }) => right(money(getValue())) },
  { accessorKey: "discount_amount", header: "Discount", cell: ({ getValue }) => right(money(getValue())) },
  { accessorKey: "payable", header: "To pay", cell: ({ getValue }) => right(money(getValue())) },
  { accessorKey: "amount_paid", header: "Paid", cell: ({ getValue }) => right(money(getValue())) },
  {
    accessorKey: "outstanding",
    header: "Due",
    cell: ({ row }) =>
      right(
        <span className={row.original.status !== "void" && row.original.outstanding > 0 ? "font-medium text-red-700 dark:text-red-400" : ""}>
          {row.original.status === "void" ? "—" : formatMoney(row.original.outstanding)}
        </span>,
      ),
  },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <FeeStatusBadge status={row.original.status} /> },
];

export function MonthlyFeesTable({ rows, totals, month }: { rows: VFeeRecord[]; totals: FeeTotals; month: string }) {
  const exportRows: ExportRow[] = [
    ...rows.map((r) => ({
      student_code: r.student_code,
      student_name: r.student_name,
      guardian_name: r.guardian_name,
      guardian_phone: r.guardian_phone,
      training_type: r.training_type,
      month: formatMonth(r.fee_month),
      base_fee: r.base_fee,
      discount_amount: r.discount_amount,
      payable: r.payable,
      amount_paid: r.amount_paid,
      outstanding: r.status === "void" ? 0 : r.outstanding,
      status: FEE_STATUS_LABEL[r.status] ?? r.status,
      due_date: r.due_date,
    })),
    {
      student_code: "TOTAL",
      student_name: "(without cancelled)",
      guardian_name: null,
      guardian_phone: null,
      training_type: null,
      month: formatMonth(month),
      ...totals,
      status: null,
      due_date: null,
    },
  ];
  return (
    <DataTable
      columns={feeColumns}
      data={rows}
      searchPlaceholder="Search name, ID…"
      emptyMessage="No fees for this month."
      rowClassName={(r) => (r.status === "void" ? "opacity-50" : undefined)}
      toolbar={
        <Export
          rows={rows.length ? exportRows : []}
          filename={`fees-${month.slice(0, 7)}`}
          sheetName="Monthly fees"
          columns={[
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "guardian_name", label: "Parent/Guardian" },
            { key: "guardian_phone", label: "Phone" },
            { key: "training_type", label: "Training type" },
            { key: "month", label: "Month" },
            { key: "base_fee", label: "Fee" },
            { key: "discount_amount", label: "Discount" },
            { key: "payable", label: "To pay" },
            { key: "amount_paid", label: "Paid" },
            { key: "outstanding", label: "Due" },
            { key: "status", label: "Status" },
            { key: "due_date", label: "Due date" },
          ]}
        />
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Outstanding
// ---------------------------------------------------------------------------
type DueStudent = Pick<VStudent, "id" | "student_code" | "full_name" | "guardian_name" | "guardian_phone" | "training_type" | "status" | "outstanding" | "unpaid_months">;

const dueStudentColumns: ColumnDef<DueStudent, unknown>[] = [
  { accessorKey: "student_code", header: "ID" },
  { accessorKey: "full_name", header: "Student", meta: { cardTitle: true }, cell: ({ row }) => <StudentLink id={row.original.id} name={row.original.full_name} /> },
  { accessorKey: "guardian_name", header: "Parent / guardian" },
  {
    accessorKey: "guardian_phone",
    header: "Phone",
    cell: ({ row }) => (
      <a href={`tel:${row.original.guardian_phone}`} className="hover:underline">
        {row.original.guardian_phone}
      </a>
    ),
  },
  { accessorKey: "training_type", header: "Training" },
  { accessorKey: "unpaid_months", header: "Unpaid months", cell: ({ getValue }) => right(getValue() as number) },
  {
    accessorKey: "outstanding",
    header: "Total due",
    cell: ({ getValue }) => right(<span className="font-medium text-red-700 dark:text-red-400">{money(getValue())}</span>),
  },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StudentStatusBadge status={row.original.status} /> },
];

export function OutstandingStudentsTable({ rows }: { rows: DueStudent[] }) {
  const exportRows: ExportRow[] = rows.map((r) => ({
    student_code: r.student_code,
    full_name: r.full_name,
    guardian_name: r.guardian_name,
    guardian_phone: r.guardian_phone,
    training_type: r.training_type,
    status: r.status === "active" ? "Active" : "Inactive",
    unpaid_months: r.unpaid_months,
    outstanding: r.outstanding,
  }));
  return (
    <DataTable
      columns={dueStudentColumns}
      data={rows}
      searchPlaceholder="Search name, ID, phone…"
      emptyMessage="No dues — everyone is paid up."
      toolbar={
        <Export
          rows={exportRows}
          filename="outstanding-students"
          sheetName="Who owes fees"
          columns={[
            { key: "student_code", label: "Student ID" },
            { key: "full_name", label: "Student" },
            { key: "guardian_name", label: "Parent/Guardian" },
            { key: "guardian_phone", label: "Phone" },
            { key: "training_type", label: "Training type" },
            { key: "status", label: "Student status" },
            { key: "unpaid_months", label: "Unpaid months" },
            { key: "outstanding", label: "Total due" },
          ]}
        />
      }
    />
  );
}

const dueMonthColumns: ColumnDef<VFeeRecord, unknown>[] = [
  { accessorKey: "student_code", header: "ID" },
  { accessorKey: "student_name", header: "Student", meta: { cardTitle: true }, cell: ({ row }) => <StudentLink id={row.original.student_id} name={row.original.student_name} /> },
  { accessorKey: "fee_month", header: "Month", cell: ({ getValue }) => formatMonth(getValue() as string) },
  { accessorKey: "payable", header: "To pay", cell: ({ getValue }) => right(money(getValue())) },
  { accessorKey: "amount_paid", header: "Paid", cell: ({ getValue }) => right(money(getValue())) },
  {
    accessorKey: "outstanding",
    header: "Due",
    cell: ({ getValue }) => right(<span className="font-medium text-red-700 dark:text-red-400">{money(getValue())}</span>),
  },
  { accessorKey: "due_date", header: "Due date", cell: ({ getValue }) => formatDate(getValue() as string | null) },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <FeeStatusBadge status={row.original.status} /> },
];

export function OutstandingMonthsTable({ rows }: { rows: VFeeRecord[] }) {
  const exportRows: ExportRow[] = rows.map((r) => ({
    student_code: r.student_code,
    student_name: r.student_name,
    guardian_phone: r.guardian_phone,
    month: formatMonth(r.fee_month),
    payable: r.payable,
    amount_paid: r.amount_paid,
    outstanding: r.outstanding,
    due_date: r.due_date,
    status: FEE_STATUS_LABEL[r.status] ?? r.status,
  }));
  return (
    <DataTable
      columns={dueMonthColumns}
      data={rows}
      searchPlaceholder="Search name, ID…"
      emptyMessage="No unpaid months."
      toolbar={
        <Export
          rows={exportRows}
          filename="outstanding-by-month"
          sheetName="Unpaid months"
          columns={[
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "guardian_phone", label: "Phone" },
            { key: "month", label: "Month" },
            { key: "payable", label: "To pay" },
            { key: "amount_paid", label: "Paid" },
            { key: "outstanding", label: "Due" },
            { key: "due_date", label: "Due date" },
            { key: "status", label: "Status" },
          ]}
        />
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------
const paymentColumns: ColumnDef<VPayment, unknown>[] = [
  { accessorKey: "paid_on", header: "Date", cell: ({ getValue }) => formatDate(getValue() as string) },
  { accessorKey: "receipt_no", header: "Receipt" },
  { accessorKey: "student_name", header: "Student", meta: { cardTitle: true }, cell: ({ row }) => <StudentLink id={row.original.student_id} name={row.original.student_name} /> },
  { accessorKey: "fee_month", header: "For month", cell: ({ getValue }) => formatMonth(getValue() as string) },
  { accessorKey: "mode", header: "Paid by", cell: ({ getValue }) => PAYMENT_MODE_LABEL[getValue() as string] ?? (getValue() as string) },
  { accessorKey: "reference", header: "Reference", cell: ({ getValue }) => (getValue() as string | null) ?? "—" },
  { accessorKey: "amount", header: "Amount", cell: ({ getValue }) => right(<span className="font-medium">{money(getValue())}</span>) },
  { accessorKey: "recorded_by_name", header: "Recorded by", cell: ({ getValue }) => (getValue() as string | null) || "—" },
];

export function CollectionsTable({ rows, from, to }: { rows: VPayment[]; from: string; to: string }) {
  const exportRows: ExportRow[] = rows.map((r) => ({
    paid_on: r.paid_on,
    receipt_no: r.receipt_no,
    student_code: r.student_code,
    student_name: r.student_name,
    fee_month: formatMonth(r.fee_month),
    mode: PAYMENT_MODE_LABEL[r.mode] ?? r.mode,
    reference: r.reference,
    amount: r.amount,
    recorded_by: r.recorded_by_name,
  }));
  return (
    <DataTable
      columns={paymentColumns}
      data={rows}
      searchPlaceholder="Search name, receipt…"
      emptyMessage="No payments in these dates."
      toolbar={
        <Export
          rows={exportRows}
          filename={`collections-${from}-to-${to}`}
          sheetName="Collections"
          columns={[
            { key: "paid_on", label: "Date" },
            { key: "receipt_no", label: "Receipt no" },
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "fee_month", label: "For month" },
            { key: "mode", label: "Mode" },
            { key: "reference", label: "Reference" },
            { key: "amount", label: "Amount" },
            { key: "recorded_by", label: "Recorded by" },
          ]}
        />
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Discounts
// ---------------------------------------------------------------------------
const discountValue = (d: Pick<VDiscount, "discount_type" | "value">) =>
  d.discount_type === "percent" ? `${Number(d.value)}%` : `${formatMoney(d.value)} / month`;

const discountColumns: ColumnDef<VDiscount, unknown>[] = [
  { accessorKey: "student_code", header: "ID" },
  { accessorKey: "student_name", header: "Student", meta: { cardTitle: true }, cell: ({ row }) => <StudentLink id={row.original.student_id} name={row.original.student_name} /> },
  { id: "value", header: "Discount", accessorFn: (d) => discountValue(d) },
  { accessorKey: "from_month", header: "From", cell: ({ getValue }) => formatMonth(getValue() as string) },
  { accessorKey: "to_month", header: "To", cell: ({ getValue }) => formatMonth(getValue() as string) },
  { accessorKey: "reason", header: "Reason", cell: ({ getValue }) => <span className="block max-w-64 truncate">{getValue() as string}</span> },
  { accessorKey: "requested_by_name", header: "Requested by", cell: ({ getValue }) => (getValue() as string | null) || "—" },
  { accessorKey: "decided_by_name", header: "Approved by", cell: ({ getValue }) => (getValue() as string | null) || "—" },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <DiscountStatusBadge status={row.original.status} /> },
];

export function DiscountsTable({ rows, filename }: { rows: VDiscount[]; filename: string }) {
  const exportRows: ExportRow[] = rows.map((r) => ({
    student_code: r.student_code,
    student_name: r.student_name,
    discount_type: r.discount_type === "percent" ? "Percent" : "Fixed amount",
    value: r.value,
    from_month: formatMonth(r.from_month),
    to_month: formatMonth(r.to_month),
    reason: r.reason,
    requested_by: r.requested_by_name,
    approved_by: r.decided_by_name,
    approved_on: r.decided_at ? formatDate(r.decided_at) : null,
  }));
  return (
    <DataTable
      columns={discountColumns}
      data={rows}
      searchPlaceholder="Search name, reason…"
      emptyMessage="No approved discounts."
      toolbar={
        <Export
          rows={exportRows}
          filename={filename}
          sheetName="Discounts"
          columns={[
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "discount_type", label: "Type" },
            { key: "value", label: "Value (₹ or %)" },
            { key: "from_month", label: "From" },
            { key: "to_month", label: "To" },
            { key: "reason", label: "Reason" },
            { key: "requested_by", label: "Requested by" },
            { key: "approved_by", label: "Approved by" },
            { key: "approved_on", label: "Approved on" },
          ]}
        />
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Stock balance
// ---------------------------------------------------------------------------
export type StockBalanceRow = VStockItem & { value_at_cost: number | null; value_at_sale: number | null };

const stockColumns: ColumnDef<StockBalanceRow, unknown>[] = [
  { accessorKey: "sku", header: "SKU" },
  { accessorKey: "name", header: "Item", cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
  { accessorKey: "category", header: "Category" },
  {
    accessorKey: "balance",
    header: "In stock",
    cell: ({ row }) =>
      right(
        <span className={row.original.is_low_stock && row.original.active ? "font-medium text-red-700 dark:text-red-400" : ""}>
          {row.original.balance} {row.original.unit}
        </span>,
      ),
  },
  { accessorKey: "reorder_level", header: "Alert at", cell: ({ getValue }) => right(getValue() as number) },
  { accessorKey: "cost_price", header: "Cost price", cell: ({ getValue }) => right(getValue() == null ? "—" : money(getValue())) },
  { accessorKey: "value_at_cost", header: "Value at cost", cell: ({ getValue }) => right(getValue() == null ? "—" : money(getValue())) },
  { accessorKey: "sale_price", header: "Sale price", cell: ({ getValue }) => right(getValue() == null ? "—" : money(getValue())) },
  { accessorKey: "value_at_sale", header: "Value at sale price", cell: ({ getValue }) => right(getValue() == null ? "—" : money(getValue())) },
  {
    accessorKey: "active",
    header: "Status",
    cell: ({ row }) =>
      !row.original.active ? (
        <span className="text-muted-foreground">Inactive</span>
      ) : row.original.is_low_stock ? (
        <span className="font-medium text-red-700 dark:text-red-400">Low</span>
      ) : (
        "OK"
      ),
  },
];

export function StockBalanceTable({ rows, filename }: { rows: StockBalanceRow[]; filename: string }) {
  const exportRows: ExportRow[] = rows.map((r) => ({
    sku: r.sku,
    name: r.name,
    category: r.category,
    unit: r.unit,
    balance: r.balance,
    reorder_level: r.reorder_level,
    cost_price: r.cost_price,
    value_at_cost: r.value_at_cost,
    sale_price: r.sale_price,
    value_at_sale: r.value_at_sale,
    status: !r.active ? "Inactive" : r.is_low_stock ? "Low stock" : "OK",
  }));
  return (
    <DataTable
      columns={stockColumns}
      data={rows}
      searchPlaceholder="Search item, SKU…"
      emptyMessage="No stock items yet."
      rowClassName={(r) => (!r.active ? "opacity-60" : undefined)}
      toolbar={
        <Export
          rows={exportRows}
          filename={filename}
          sheetName="Stock now"
          columns={[
            { key: "sku", label: "SKU" },
            { key: "name", label: "Item" },
            { key: "category", label: "Category" },
            { key: "unit", label: "Unit" },
            { key: "balance", label: "In stock" },
            { key: "reorder_level", label: "Reorder level" },
            { key: "cost_price", label: "Cost price" },
            { key: "value_at_cost", label: "Value at cost" },
            { key: "sale_price", label: "Sale price" },
            { key: "value_at_sale", label: "Value at sale price" },
            { key: "status", label: "Status" },
          ]}
        />
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Stock movements
// ---------------------------------------------------------------------------
const movementColumns: ColumnDef<VStockTransaction, unknown>[] = [
  { accessorKey: "txn_date", header: "Date", cell: ({ getValue }) => formatDate(getValue() as string) },
  { accessorKey: "item_name", header: "Item", cell: ({ row }) => <span className="font-medium">{row.original.item_name}</span> },
  { accessorKey: "txn_type", header: "Type", cell: ({ getValue }) => STOCK_TXN_LABEL[getValue() as string] ?? (getValue() as string) },
  {
    accessorKey: "qty_change",
    header: "Qty",
    cell: ({ row }) =>
      right(
        <span className={row.original.qty_change < 0 ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}>
          {row.original.qty_change > 0 ? "+" : ""}
          {row.original.qty_change} {row.original.unit}
        </span>,
      ),
  },
  { accessorKey: "unit_price", header: "Unit price", cell: ({ getValue }) => right(getValue() == null ? "—" : money(getValue())) },
  {
    id: "party",
    header: "Student / to / from",
    accessorFn: (r) => r.student_name ?? r.issued_to ?? r.supplier ?? "",
    cell: ({ row }) =>
      row.original.student_id && row.original.student_name ? (
        <StudentLink id={row.original.student_id} name={row.original.student_name} />
      ) : (
        row.original.issued_to || row.original.supplier || "—"
      ),
  },
  { accessorKey: "reference", header: "Reference", cell: ({ getValue }) => (getValue() as string | null) || "—" },
];

export function StockMovementsTable({ rows, from, to }: { rows: VStockTransaction[]; from: string; to: string }) {
  const exportRows: ExportRow[] = rows.map((r) => ({
    txn_date: r.txn_date,
    sku: r.sku,
    item_name: r.item_name,
    txn_type: STOCK_TXN_LABEL[r.txn_type] ?? r.txn_type,
    qty_change: r.qty_change,
    unit: r.unit,
    unit_price: r.unit_price,
    value: r.unit_price == null ? null : Math.abs(r.qty_change) * Number(r.unit_price),
    student_code: r.student_code,
    student_name: r.student_name,
    issued_to: r.issued_to,
    supplier: r.supplier,
    reference: r.reference,
    notes: r.notes,
  }));
  return (
    <DataTable
      columns={movementColumns}
      data={rows}
      searchPlaceholder="Search item, student…"
      emptyMessage="Nothing recorded between these dates."
      toolbar={
        <Export
          rows={exportRows}
          filename={`stock-movements-${from}-to-${to}`}
          sheetName="Stock history"
          columns={[
            { key: "txn_date", label: "Date" },
            { key: "sku", label: "SKU" },
            { key: "item_name", label: "Item" },
            { key: "txn_type", label: "Type" },
            { key: "qty_change", label: "Quantity (+in / -out)" },
            { key: "unit", label: "Unit" },
            { key: "unit_price", label: "Unit price" },
            { key: "value", label: "Value" },
            { key: "student_code", label: "Student ID" },
            { key: "student_name", label: "Student" },
            { key: "issued_to", label: "Issued to" },
            { key: "supplier", label: "Supplier" },
            { key: "reference", label: "Reference" },
            { key: "notes", label: "Notes" },
          ]}
        />
      }
    />
  );
}
