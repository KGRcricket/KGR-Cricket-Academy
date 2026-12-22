import type { Metadata } from "next";
import Link from "next/link";
import { ExportButtons } from "@/components/export-buttons";
import { MonthPicker } from "@/components/month-picker";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireRole } from "@/lib/auth";
import { currentMonthKey, formatDate, formatMoney, formatMonth, PAYMENT_MODE_LABEL, STOCK_TXN_LABEL, todayISO, toMonthStart } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import {
  CollectionsTable,
  DiscountsTable,
  MonthlyFeesTable,
  OutstandingMonthsTable,
  OutstandingStudentsTable,
  StockBalanceTable,
  StockMovementsTable,
  type FeeTotals,
  type StockBalanceRow,
} from "./report-tables";

export const metadata: Metadata = { title: "Reports" };

const REPORTS = [
  { key: "monthly-fees", label: "Monthly fees", description: "Every fee record for one month, with totals." },
  { key: "outstanding", label: "Outstanding dues", description: "Students who still owe money, and which months are unpaid." },
  { key: "collections", label: "Collections", description: "Payments received between two dates, by payment mode and by day." },
  { key: "discounts", label: "Discounts", description: "Approved discounts. Pick months to see only discounts active in that period." },
  { key: "stock-balance", label: "Stock balance", description: "How much of each item is in stock, and what it is worth." },
  { key: "stock-movements", label: "Stock movements", description: "Stock received, issued, sold and adjusted between two dates." },
] as const;
type ReportKey = (typeof REPORTS)[number]["key"];

/** Supabase returns at most this many rows per request by default. */
const ROW_CAP = 1000;

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}$/.test(v) && !!toMonthStart(v);
const num = (v: unknown) => Number(v ?? 0) || 0;
const sum = <T,>(rows: T[], pick: (r: T) => unknown) => rows.reduce((acc, r) => acc + num(pick(r)), 0);

type SP = Record<string, string | string[] | undefined>;

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  await requireRole("viewer");
  const sp = await searchParams;
  const active: ReportKey = REPORTS.some((r) => r.key === sp.report) ? (sp.report as ReportKey) : "monthly-fees";
  const meta = REPORTS.find((r) => r.key === active)!;

  return (
    <>
      <PageHeader title="Reports" description="View, filter and download academy reports as CSV or Excel." />

      <nav aria-label="Reports" className="mb-6 flex flex-wrap gap-2">
        {REPORTS.map((r) => (
          <Link
            key={r.key}
            href={`/reports?report=${r.key}`}
            aria-current={r.key === active ? "page" : undefined}
            className={buttonVariants({ variant: r.key === active ? "default" : "outline", size: "sm" })}
          >
            {r.label}
          </Link>
        ))}
      </nav>

      <section className="grid gap-4">
        <div>
          <h2 className="text-lg font-semibold">{meta.label}</h2>
          <p className="text-sm text-muted-foreground">{meta.description}</p>
        </div>
        {active === "monthly-fees" && <MonthlyFeesReport sp={sp} />}
        {active === "outstanding" && <OutstandingReport />}
        {active === "collections" && <CollectionsReport sp={sp} />}
        {active === "discounts" && <DiscountsReport sp={sp} />}
        {active === "stock-balance" && <StockBalanceReport />}
        {active === "stock-movements" && <StockMovementsReport sp={sp} />}
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------
// Shared bits
// ---------------------------------------------------------------------------
function LoadError({ message }: { message: string }) {
  return (
    <Alert variant="destructive">
      <AlertDescription>Could not load this report: {message}</AlertDescription>
    </Alert>
  );
}

function CapNote({ count }: { count: number }) {
  if (count < ROW_CAP) return null;
  return (
    <p className="text-xs text-amber-700 dark:text-amber-400">
      Showing the first {ROW_CAP} rows only. Narrow the dates to see everything.
    </p>
  );
}

function Totals({ items }: { items: { label: string; value: React.ReactNode; tone?: "bad" }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((it) => (
        <div key={it.label} className="rounded-xl border p-3">
          <dt className="text-xs text-muted-foreground">{it.label}</dt>
          <dd className={cn("text-lg font-semibold tabular-nums", it.tone === "bad" && "text-red-700 dark:text-red-400")}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Plain GET form so filters work without JavaScript and stay in the URL. */
function RangeForm({
  report,
  from,
  to,
  type,
  clearable,
}: {
  report: ReportKey;
  from: string;
  to: string;
  type: "date" | "month";
  clearable?: boolean;
}) {
  return (
    <form method="get" action="/reports" className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="report" value={report} />
      <div className="grid gap-1.5">
        <Label htmlFor="from">From</Label>
        <Input id="from" name="from" type={type} defaultValue={from} className="w-44" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="to">To</Label>
        <Input id="to" name="to" type={type} defaultValue={to} className="w-44" />
      </div>
      <Button type="submit" size="sm" className="h-8">
        Show
      </Button>
      {clearable ? (
        <Link href={`/reports?report=${report}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Show all
        </Link>
      ) : null}
    </form>
  );
}

/** from/to dates from the URL, defaulting to the 1st of this month → today. */
function dateRange(sp: SP) {
  const today = todayISO();
  let from = isDate(sp.from) ? sp.from : `${today.slice(0, 7)}-01`;
  let to = isDate(sp.to) ? sp.to : today;
  if (from > to) [from, to] = [to, from];
  return { from, to };
}

function SummaryTable({ head, rows }: { head: [string, string, string]; rows: [string, string | number, string][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm tabular-nums">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">{head[0]}</th>
            <th className="px-3 py-2 text-right font-medium">{head[1]}</th>
            <th className="px-3 py-2 text-right font-medium">{head[2]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b, c], i) => (
            <tr key={`${a}-${i}`} className="border-t">
              <td className="px-3 py-2">{a}</td>
              <td className="px-3 py-2 text-right">{b}</td>
              <td className="px-3 py-2 text-right font-medium">{c}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
async function MonthlyFeesReport({ sp }: { sp: SP }) {
  const month = isMonth(sp.month) ? sp.month : currentMonthKey();
  const monthStart = toMonthStart(month)!;
  const supabase = await createClient();
  const { data, error } = await supabase.from("v_fee_records").select("*").eq("fee_month", monthStart).order("student_name");
  const rows = data ?? [];
  const live = rows.filter((r) => r.status !== "void");
  const totals: FeeTotals = {
    base_fee: sum(live, (r) => r.base_fee),
    discount_amount: sum(live, (r) => r.discount_amount),
    payable: sum(live, (r) => r.payable),
    amount_paid: sum(live, (r) => r.amount_paid),
    outstanding: sum(live, (r) => r.outstanding),
  };
  const counts = { paid: 0, partial: 0, unpaid: 0, void: 0 };
  rows.forEach((r) => counts[r.status]++);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <MonthPicker value={month} />
        <span className="text-sm text-muted-foreground">
          {live.length} records · {counts.paid} paid · {counts.partial} partly paid · {counts.unpaid} unpaid
          {counts.void ? ` · ${counts.void} void (not counted)` : ""}
        </span>
      </div>
      {error ? (
        <LoadError message={error.message} />
      ) : (
        <>
          <Totals
            items={[
              { label: "Total fees", value: formatMoney(totals.base_fee) },
              { label: "Discounts", value: formatMoney(totals.discount_amount) },
              { label: "Payable", value: formatMoney(totals.payable) },
              { label: "Collected", value: formatMoney(totals.amount_paid) },
              { label: "Still due", value: formatMoney(totals.outstanding), tone: totals.outstanding > 0 ? "bad" : undefined },
            ]}
          />
          <MonthlyFeesTable rows={rows} totals={totals} month={monthStart} />
          <CapNote count={rows.length} />
        </>
      )}
    </>
  );
}

async function OutstandingReport() {
  const supabase = await createClient();
  const [students, months] = await Promise.all([
    supabase
      .from("v_students")
      .select("id, student_code, full_name, guardian_name, guardian_phone, training_type, status, outstanding, unpaid_months")
      .gt("outstanding", 0)
      .order("outstanding", { ascending: false }),
    supabase
      .from("v_fee_records")
      .select("*")
      .in("status", ["unpaid", "partial"])
      .order("student_name")
      .order("fee_month"),
  ]);
  const error = students.error ?? months.error;
  if (error) return <LoadError message={error.message} />;
  const studentRows = students.data ?? [];
  const monthRows = months.data ?? [];
  const total = sum(studentRows, (r) => r.outstanding);

  return (
    <>
      <Totals
        items={[
          { label: "Students with dues", value: studentRows.length },
          { label: "Unpaid months", value: monthRows.length },
          { label: "Total outstanding", value: formatMoney(total), tone: total > 0 ? "bad" : undefined },
        ]}
      />
      <h3 className="mt-2 font-medium">By student</h3>
      <OutstandingStudentsTable rows={studentRows} />
      <h3 className="mt-4 font-medium">Month by month</h3>
      <OutstandingMonthsTable rows={monthRows} />
      <CapNote count={monthRows.length} />
    </>
  );
}

async function CollectionsReport({ sp }: { sp: SP }) {
  const { from, to } = dateRange(sp);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("v_payments")
    .select("*")
    .eq("voided", false)
    .gte("paid_on", from)
    .lte("paid_on", to)
    .order("paid_on", { ascending: false })
    .order("receipt_no", { ascending: false });
  const rows = data ?? [];
  const total = sum(rows, (r) => r.amount);

  const byMode = new Map<string, { count: number; amount: number }>();
  const byDay = new Map<string, { count: number; amount: number }>();
  for (const r of rows) {
    const m = byMode.get(r.mode) ?? { count: 0, amount: 0 };
    m.count++;
    m.amount += num(r.amount);
    byMode.set(r.mode, m);
    const d = byDay.get(r.paid_on) ?? { count: 0, amount: 0 };
    d.count++;
    d.amount += num(r.amount);
    byDay.set(r.paid_on, d);
  }
  const modeRows = [...byMode.entries()].sort((a, b) => b[1].amount - a[1].amount);
  const dayRows = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <>
      <RangeForm report="collections" from={from} to={to} type="date" />
      {error ? (
        <LoadError message={error.message} />
      ) : (
        <>
          <Totals
            items={[
              { label: "Total collected", value: formatMoney(total) },
              { label: "Payments", value: rows.length },
              { label: "Days with payments", value: dayRows.length },
            ]}
          />
          {rows.length ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="grid content-start gap-2">
                <h3 className="font-medium">By payment mode</h3>
                <SummaryTable
                  head={["Mode", "Payments", "Amount"]}
                  rows={[
                    ...modeRows.map(([mode, v]): [string, number, string] => [PAYMENT_MODE_LABEL[mode] ?? mode, v.count, formatMoney(v.amount)]),
                    ["Total", rows.length, formatMoney(total)],
                  ]}
                />
              </div>
              <div className="grid content-start gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-medium">By day</h3>
                  <ExportButtons
                    rows={dayRows.map(([day, v]) => ({ day, count: v.count, amount: v.amount }))}
                    filename={`collections-by-day-${from}-to-${to}`}
                    sheetName="By day"
                    columns={[
                      { key: "day", label: "Date" },
                      { key: "count", label: "Payments" },
                      { key: "amount", label: "Amount" },
                    ]}
                  />
                </div>
                <SummaryTable
                  head={["Date", "Payments", "Amount"]}
                  rows={dayRows.map(([day, v]): [string, number, string] => [formatDate(day), v.count, formatMoney(v.amount)])}
                />
              </div>
            </div>
          ) : null}
          <h3 className="mt-2 font-medium">All payments</h3>
          <CollectionsTable rows={rows} from={from} to={to} />
          <CapNote count={rows.length} />
        </>
      )}
    </>
  );
}

async function DiscountsReport({ sp }: { sp: SP }) {
  let from = isMonth(sp.from) ? sp.from : "";
  let to = isMonth(sp.to) ? sp.to : "";
  if (from && to && from > to) [from, to] = [to, from];
  const supabase = await createClient();
  let query = supabase.from("v_discounts").select("*").eq("status", "approved");
  // Discounts that are active at any point within the chosen months.
  if (to) query = query.lte("from_month", toMonthStart(to)!);
  if (from) query = query.gte("to_month", toMonthStart(from)!);
  const { data, error } = await query.order("from_month", { ascending: false }).order("student_name");
  const rows = data ?? [];
  const filename = from || to ? `discounts-${from || "start"}-to-${to || "now"}` : "discounts-all";

  return (
    <>
      <RangeForm report="discounts" from={from} to={to} type="month" clearable={!!(from || to)} />
      <p className="text-sm text-muted-foreground">
        {from || to
          ? `Showing discounts active between ${from ? formatMonth(toMonthStart(from)) : "the start"} and ${to ? formatMonth(toMonthStart(to)) : "now"}.`
          : "Showing all approved discounts."}{" "}
        The amount actually taken off each month is in the Monthly fees report (Discount column).
      </p>
      {error ? (
        <LoadError message={error.message} />
      ) : (
        <>
          <Totals
            items={[
              { label: "Approved discounts", value: rows.length },
              { label: "Students", value: new Set(rows.map((r) => r.student_id)).size },
            ]}
          />
          <DiscountsTable rows={rows} filename={filename} />
          <CapNote count={rows.length} />
        </>
      )}
    </>
  );
}

async function StockBalanceReport() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("v_stock_items").select("*").order("active", { ascending: false }).order("name");
  if (error) return <LoadError message={error.message} />;
  const rows: StockBalanceRow[] = (data ?? []).map((r) => ({
    ...r,
    value_at_cost: r.cost_price == null ? null : num(r.balance) * num(r.cost_price),
    value_at_sale: r.sale_price == null ? null : num(r.balance) * num(r.sale_price),
  }));
  const activeRows = rows.filter((r) => r.active);

  return (
    <>
      <Totals
        items={[
          { label: "Active items", value: activeRows.length },
          { label: "Low stock", value: activeRows.filter((r) => r.is_low_stock).length, tone: activeRows.some((r) => r.is_low_stock) ? "bad" : undefined },
          { label: "Value at cost", value: formatMoney(sum(rows, (r) => r.value_at_cost)) },
          { label: "Value at sale price", value: formatMoney(sum(rows, (r) => r.value_at_sale)) },
        ]}
      />
      <StockBalanceTable rows={rows} filename={`stock-balance-${todayISO()}`} />
      <CapNote count={rows.length} />
    </>
  );
}

async function StockMovementsReport({ sp }: { sp: SP }) {
  const { from, to } = dateRange(sp);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("v_stock_transactions")
    .select("*")
    .eq("voided", false)
    .gte("txn_date", from)
    .lte("txn_date", to)
    .order("txn_date", { ascending: false })
    .order("created_at", { ascending: false });
  const rows = data ?? [];

  const byType = new Map<string, { count: number; qty: number; value: number }>();
  for (const r of rows) {
    const t = byType.get(r.txn_type) ?? { count: 0, qty: 0, value: 0 };
    t.count++;
    t.qty += num(r.qty_change);
    if (r.unit_price != null) t.value += Math.abs(num(r.qty_change)) * num(r.unit_price);
    byType.set(r.txn_type, t);
  }
  const order = Object.keys(STOCK_TXN_LABEL);
  const typeRows = [...byType.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));

  return (
    <>
      <RangeForm report="stock-movements" from={from} to={to} type="date" />
      {error ? (
        <LoadError message={error.message} />
      ) : (
        <>
          <Totals
            items={[
              { label: "Movements", value: rows.length },
              { label: "Sales value", value: formatMoney(byType.get("sale")?.value ?? 0) },
              { label: "Purchases value", value: formatMoney(byType.get("stock_in")?.value ?? 0) },
            ]}
          />
          {typeRows.length ? (
            <div className="grid gap-2 lg:max-w-xl">
              <h3 className="font-medium">By type</h3>
              <SummaryTable
                head={["Type", "Entries", "Quantity (+in / −out)"]}
                rows={typeRows.map(([type, v]): [string, number, string] => [
                  STOCK_TXN_LABEL[type] ?? type,
                  v.count,
                  `${v.qty > 0 ? "+" : ""}${v.qty}`,
                ])}
              />
            </div>
          ) : null}
          <h3 className="mt-2 font-medium">All movements</h3>
          <StockMovementsTable rows={rows} from={from} to={to} />
          <CapNote count={rows.length} />
        </>
      )}
    </>
  );
}
