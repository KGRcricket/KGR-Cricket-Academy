import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangleIcon, BoxesIcon, HistoryIcon, IndianRupeeIcon, PackageIcon } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { hasRole, requireRole } from "@/lib/auth";
import { formatMoney, todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { RecordStockTxnDialog, StockItemDialog } from "./stock-dialogs";
import { StockTable } from "./stock-table";

export const metadata: Metadata = { title: "Stock" };

const FILTERS = [
  { key: "active", label: "In use" },
  { key: "low", label: "Running low" },
  { key: "inactive", label: "Not in use" },
  { key: "all", label: "All" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

export default async function StockPage({ searchParams }: PageProps<"/stock">) {
  const session = await requireRole("viewer");
  const isStaff = hasRole(session, "staff");
  const isAdmin = hasRole(session, "admin");
  const sp = await searchParams;
  const show: FilterKey = FILTERS.some((f) => f.key === sp.show) ? (sp.show as FilterKey) : "active";
  const category = typeof sp.category === "string" && sp.category ? sp.category : undefined;

  const supabase = await createClient();
  const [{ data: allItems, error }, { data: students }] = await Promise.all([
    supabase.from("v_stock_items").select("*").order("name"),
    isStaff
      ? supabase.from("students").select("id, full_name, student_code").eq("status", "active").order("full_name")
      : Promise.resolve({ data: [] as { id: string; full_name: string; student_code: string }[] }),
  ]);

  const items = allItems ?? [];
  const active = items.filter((i) => i.active);
  const low = active.filter((i) => i.is_low_stock);
  const stockValue = items.reduce((sum, i) => sum + Math.max(i.balance, 0) * Number(i.cost_price ?? 0), 0);
  const categories = [...new Set(items.map((i) => i.category))].sort((a, b) => a.localeCompare(b));

  const shown = items.filter((i) => {
    if (category && i.category !== category) return false;
    if (show === "active") return i.active;
    if (show === "low") return i.active && i.is_low_stock;
    if (show === "inactive") return !i.active;
    return true;
  });

  const link = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const next = { show, category, ...patch };
    Object.entries(next).forEach(([k, v]) => v && params.set(k, v));
    return `/stock?${params.toString()}`;
  };

  const itemOptions = active.map((i) => ({
    id: i.id,
    name: i.name,
    unit: i.unit,
    balance: i.balance,
    sale_price: i.sale_price,
    cost_price: i.cost_price,
  }));
  const studentOptions = (students ?? []).map((s) => ({ id: s.id, label: `${s.full_name} (${s.student_code})` }));

  return (
    <>
      <BackLink href="/" phoneOnly>Home</BackLink>
      <PageHeader
        title="Stock"
        description="Balls, bats and kit: how many you have and what to buy."
        actions={
          <>
            <Link href="/stock/movements" className={buttonVariants({ variant: "outline" })}>
              <HistoryIcon /> Stock history
            </Link>
            {isStaff ? (
              <>
                <RecordStockTxnDialog items={itemOptions} students={studentOptions} isAdmin={isAdmin} today={todayISO()} />
                <StockItemDialog />
              </>
            ) : null}
          </>
        }
      />

      {low.length > 0 ? (
        <Alert variant="destructive" className="mb-4">
          <AlertTriangleIcon />
          <AlertTitle>
            {low.length} item{low.length === 1 ? " is" : "s are"} running low
          </AlertTitle>
          <AlertDescription>
            <span>
              {low
                .slice(0, 5)
                .map((i) => `${i.name} (${i.balance} ${i.unit})`)
                .join(", ")}
              {low.length > 5 ? ` and ${low.length - 5} more` : ""}.{" "}
              <Link href={link({ show: "low", category: undefined })} className="font-medium underline">
                See the list
              </Link>
            </span>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 max-sm:[&>:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Items" value={active.length} icon={<PackageIcon />} />
        <StatCard
          label="Running low"
          value={low.length}
          tone={low.length > 0 ? "bad" : "good"}
          hint="Time to buy more"
          icon={<BoxesIcon />}
        />
        <StatCard label="Stock value" value={formatMoney(stockValue)} hint="What you paid for it" icon={<IndianRupeeIcon />} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={link({ show: f.key })}
            className={buttonVariants({ variant: show === f.key ? "default" : "outline", size: "sm" })}
          >
            {f.label}
            {f.key === "low" && low.length > 0 ? <span className="tabular-nums">({low.length})</span> : null}
          </Link>
        ))}
        {categories.length > 1 ? (
          <>
            <span className="mx-1 hidden w-px bg-border sm:block" />
            <Link
              href={link({ category: undefined })}
              className={buttonVariants({ variant: !category ? "secondary" : "ghost", size: "sm" })}
            >
              All categories
            </Link>
            {categories.map((c) => (
              <Link
                key={c}
                href={link({ category: c })}
                className={buttonVariants({ variant: category === c ? "secondary" : "ghost", size: "sm" })}
              >
                {c}
              </Link>
            ))}
          </>
        ) : null}
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load stock: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <StockTable items={shown} />
      )}
    </>
  );
}
