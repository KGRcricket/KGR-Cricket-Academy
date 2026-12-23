import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangleIcon, ArrowLeftIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { LowStockBadge } from "@/components/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { hasRole, requireRole } from "@/lib/auth";
import { formatDate, formatMoney, todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { MovementsTable } from "../movements-table";
import { ItemActiveToggle, RecordStockTxnDialog, StockItemDialog } from "../stock-dialogs";

export const metadata: Metadata = { title: "Stock item" };

export default async function StockItemPage({ params }: PageProps<"/stock/[id]">) {
  const session = await requireRole("viewer");
  const isStaff = hasRole(session, "staff");
  const isAdmin = hasRole(session, "admin");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: item }, { data: movements, error }, { data: students }] = await Promise.all([
    supabase.from("v_stock_items").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("v_stock_transactions")
      .select("*")
      .eq("item_id", id)
      .order("txn_date", { ascending: false })
      .order("created_at", { ascending: false }),
    isStaff
      ? supabase.from("students").select("id, full_name, student_code").eq("status", "active").order("full_name")
      : Promise.resolve({ data: [] as { id: string; full_name: string; student_code: string }[] }),
  ]);
  if (!item) notFound();

  const studentOptions = (students ?? []).map((s) => ({ id: s.id, label: `${s.full_name} (${s.student_code})` }));
  const stockValue = Math.max(item.balance, 0) * Number(item.cost_price ?? 0);

  return (
    <>
      <Link href="/stock" className={buttonVariants({ variant: "ghost", size: "sm", className: "mb-2 -ml-2" })}>
        <ArrowLeftIcon /> Stock
      </Link>
      <PageHeader
        title={item.name}
        description={`${item.sku} · ${item.category}${item.active ? "" : " · Inactive"}`}
        actions={
          isStaff ? (
            <>
              <RecordStockTxnDialog
                items={[
                  {
                    id: item.id,
                    name: item.name,
                    unit: item.unit,
                    balance: item.balance,
                    sale_price: item.sale_price,
                    cost_price: item.cost_price,
                  },
                ]}
                students={studentOptions}
                defaultItemId={item.id}
                isAdmin={isAdmin}
                today={todayISO()}
              />
              <StockItemDialog item={item} />
              <ItemActiveToggle id={item.id} active={item.active} />
            </>
          ) : null
        }
      />

      {item.active && item.is_low_stock ? (
        <Alert variant="destructive" className="mb-4">
          <AlertTriangleIcon />
          <AlertDescription>
            Low stock: {item.balance} {item.unit} left (alert set at {item.reorder_level}). Time to buy more.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Detail label="In stock">
              <span className="text-2xl font-semibold tabular-nums">
                {item.balance} <span className="text-base font-normal text-muted-foreground">{item.unit}</span>
              </span>
            </Detail>
            <Detail label="Status">
              {item.active ? <LowStockBadge low={item.is_low_stock} /> : <span className="text-muted-foreground">Inactive</span>}
            </Detail>
            <Detail label="Low-stock alert at">
              {item.reorder_level} {item.unit}
            </Detail>
            <Detail label="Stock value">{formatMoney(stockValue)}</Detail>
            <Detail label="Cost price">{item.cost_price == null ? "—" : formatMoney(item.cost_price)}</Detail>
            <Detail label="Selling price">{item.sale_price == null ? "—" : formatMoney(item.sale_price)}</Detail>
            <Detail label="Category">{item.category}</Detail>
            <Detail label="Added">{formatDate(item.created_at)}</Detail>
            {item.notes ? (
              <Detail label="Notes" className="col-span-2 sm:col-span-4">
                <span className="whitespace-pre-line">{item.notes}</span>
              </Detail>
            ) : null}
          </dl>
        </CardContent>
      </Card>

      <h2 className="mb-3 text-lg font-semibold">History</h2>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load the history: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <MovementsTable movements={movements ?? []} isAdmin={isAdmin} showItem={false} filename={`stock-${item.sku}`} />
      )}
    </>
  );
}

function Detail({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  );
}
