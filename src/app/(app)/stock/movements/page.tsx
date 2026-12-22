import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, IndianRupeeIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { hasRole, requireRole } from "@/lib/auth";
import type { StockTxnType } from "@/lib/database.types";
import { currentMonthKey, formatMoney, STOCK_TXN_LABEL, todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { MovementsTable } from "../movements-table";
import { RecordStockTxnDialog } from "../stock-dialogs";

export const metadata: Metadata = { title: "Stock movements" };

const TYPES = ["stock_in", "issue", "sale", "usage", "adjustment"] as const satisfies readonly StockTxnType[];
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function StockMovementsPage({ searchParams }: PageProps<"/stock/movements">) {
  const session = await requireRole("viewer");
  const isStaff = hasRole(session, "staff");
  const isAdmin = hasRole(session, "admin");
  const sp = await searchParams;

  const today = todayISO();
  let from = isDate(sp.from) ? sp.from : `${currentMonthKey()}-01`;
  let to = isDate(sp.to) ? sp.to : today;
  if (from > to) [from, to] = [to, from];
  const type = TYPES.find((t) => t === sp.type);
  const includeVoided = sp.voided === "1";

  const supabase = await createClient();
  let query = supabase
    .from("v_stock_transactions")
    .select("*")
    .gte("txn_date", from)
    .lte("txn_date", to)
    .order("txn_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (type) query = query.eq("txn_type", type);
  if (!includeVoided) query = query.eq("voided", false);

  const [{ data: movements, error }, { data: items }, { data: students }] = await Promise.all([
    query,
    isStaff
      ? supabase.from("v_stock_items").select("id, name, unit, balance, sale_price, cost_price").eq("active", true).order("name")
      : Promise.resolve({
          data: [] as { id: string; name: string; unit: string; balance: number; sale_price: number | null; cost_price: number | null }[],
        }),
    isStaff
      ? supabase.from("students").select("id, full_name, student_code").eq("status", "active").order("full_name")
      : Promise.resolve({ data: [] as { id: string; full_name: string; student_code: string }[] }),
  ]);

  const rows = movements ?? [];
  const counted = rows.filter((r) => !r.voided);
  const qtyIn = counted.reduce((s, r) => s + (r.qty_change > 0 ? r.qty_change : 0), 0);
  const qtyOut = counted.reduce((s, r) => s + (r.qty_change < 0 ? -r.qty_change : 0), 0);
  const salesValue = counted
    .filter((r) => r.txn_type === "sale")
    .reduce((s, r) => s + -r.qty_change * Number(r.unit_price ?? 0), 0);

  const studentOptions = (students ?? []).map((s) => ({ id: s.id, label: `${s.full_name} (${s.student_code})` }));

  return (
    <>
      <Link href="/stock" className={buttonVariants({ variant: "ghost", size: "sm", className: "mb-2 -ml-2" })}>
        <ArrowLeftIcon /> Stock
      </Link>
      <PageHeader
        title="Stock movements"
        description="Every stock in, issue, sale, usage and adjustment."
        actions={
          isStaff ? (
            <RecordStockTxnDialog items={items ?? []} students={studentOptions} isAdmin={isAdmin} today={today} />
          ) : null
        }
      />

      <Form action="/stock/movements" className="mb-4 grid grid-cols-2 items-end gap-3 rounded-xl border p-3 sm:flex sm:flex-wrap">
        <div className="grid gap-1.5">
          <Label htmlFor="from">From</Label>
          <Input id="from" name="from" type="date" defaultValue={from} max={today} className="sm:w-40" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="to">To</Label>
          <Input id="to" name="to" type="date" defaultValue={to} className="sm:w-40" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="type">Type</Label>
          <NativeSelect id="type" name="type" defaultValue={type ?? ""} className="w-full sm:w-44">
            <NativeSelectOption value="">All types</NativeSelectOption>
            {TYPES.map((t) => (
              <NativeSelectOption key={t} value={t}>
                {STOCK_TXN_LABEL[t]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <label className="flex h-8 items-center gap-2 text-sm">
          <input type="checkbox" name="voided" value="1" defaultChecked={includeVoided} className="size-4" />
          Include voided
        </label>
        <Button type="submit" variant="secondary" className="col-span-2 sm:col-span-1">
          Apply
        </Button>
      </Form>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard label="Quantity in" value={qtyIn} hint="Stock in + positive adjustments" icon={<ArrowDownIcon />} tone="good" />
        <StatCard label="Quantity out" value={qtyOut} hint="Issues, sales, usage + negative adjustments" icon={<ArrowUpIcon />} />
        <StatCard label="Sales value" value={formatMoney(salesValue)} hint="Sum of sale qty × unit price" icon={<IndianRupeeIcon />} />
      </div>
      {includeVoided ? (
        <p className="mb-2 text-xs text-muted-foreground">Voided entries are listed but not counted in the totals.</p>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load movements: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <MovementsTable movements={rows} isAdmin={isAdmin} filename={`stock-movements-${from}-to-${to}`} />
      )}
    </>
  );
}
