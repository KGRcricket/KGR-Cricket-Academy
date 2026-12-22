import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangleIcon,
  BadgePercentIcon,
  CalendarClockIcon,
  CircleCheckIcon,
  IndianRupeeIcon,
  PackageIcon,
  TrendingDownIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import { MonthPicker } from "@/components/month-picker";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hasRole, requireRole } from "@/lib/auth";
import type { DashboardSummary } from "@/lib/database.types";
import { currentMonthKey, formatMoney, formatMonth, toMonthStart } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { TrendChart } from "./dashboard/trend-chart";

export const metadata: Metadata = { title: "Dashboard" };

const n = (v: unknown) => Number(v ?? 0) || 0;

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const session = await requireRole("viewer");
  const isAdmin = hasRole(session, "admin");
  const isStaff = hasRole(session, "staff");
  const sp = await searchParams;
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) && toMonthStart(sp.month) ? sp.month : currentMonthKey();
  const monthStart = toMonthStart(month)!;
  const denied = sp.denied === "1";

  const supabase = await createClient();
  const [summaryRes, topRes, lowRes] = await Promise.all([
    supabase.rpc("dashboard_summary", { p_month: monthStart }),
    supabase
      .from("v_students")
      .select("id, student_code, full_name, outstanding, unpaid_months, training_type")
      .gt("outstanding", 0)
      .order("outstanding", { ascending: false })
      .limit(5),
    supabase
      .from("v_stock_items")
      .select("id, sku, name, unit, balance, reorder_level")
      .eq("is_low_stock", true)
      .eq("active", true)
      .order("balance")
      .limit(8),
  ]);

  const deniedAlert = denied ? (
    <Alert variant="destructive" className="mb-4">
      <AlertTriangleIcon />
      <AlertDescription>You don&apos;t have permission to open that page.</AlertDescription>
    </Alert>
  ) : null;

  if (summaryRes.error || !summaryRes.data) {
    return (
      <>
        <PageHeader title="Dashboard" />
        {deniedAlert}
        <Alert variant="destructive">
          <AlertDescription>Could not load the dashboard: {summaryRes.error?.message ?? "no data"}</AlertDescription>
        </Alert>
      </>
    );
  }

  const s = summaryRes.data as DashboardSummary;
  const activeStudents = n(s.active_students);
  const totalStudents = activeStudents + n(s.inactive_students);
  const expected = n(s.expected);
  const collected = n(s.collected);
  const outstanding = n(s.outstanding);
  const arrears = n(s.total_arrears);
  const pending = n(s.pending_discounts);
  const lowStock = n(s.low_stock_count);
  const records = n(s.fee_records_count);
  const collectedPct = expected > 0 ? Math.round((collected / expected) * 100) : null;
  const trend = (s.trend ?? []).map((t) => ({ month: t.month, expected: n(t.expected), collected: n(t.collected) }));
  const topStudents = topRes.data ?? [];
  const lowItems = lowRes.data ?? [];

  if (totalStudents === 0) {
    return (
      <>
        <PageHeader title="Dashboard" description="Welcome! Let's set up your academy." />
        {deniedAlert}
        <GetStarted isAdmin={isAdmin} isStaff={isStaff} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Fees and students for ${formatMonth(monthStart)}.`}
        actions={<MonthPicker value={month} />}
      />
      {deniedAlert}

      {isAdmin && pending > 0 ? (
        <Alert className="mb-4 border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40">
          <BadgePercentIcon />
          <AlertTitle>
            {pending} discount {pending === 1 ? "request is" : "requests are"} waiting for your approval
          </AlertTitle>
          <AlertDescription>
            <Link href="/discounts" className="font-medium underline underline-offset-4">
              Review discounts
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active students"
          value={activeStudents}
          icon={<UsersIcon />}
          hint={s.by_training_type?.length ? s.by_training_type.map((t) => `${t.name}: ${n(t.count)}`).join(" · ") : undefined}
        />
        <StatCard label="Expected this month" value={formatMoney(expected)} icon={<IndianRupeeIcon />} hint={`${records} fee ${records === 1 ? "record" : "records"}`} />
        <StatCard
          label="Collected"
          value={formatMoney(collected)}
          icon={<WalletIcon />}
          tone={expected > 0 && collected >= expected ? "good" : undefined}
          hint={collectedPct !== null ? `${collectedPct}% of expected` : "Nothing expected yet"}
        />
        <StatCard
          label="Outstanding this month"
          value={formatMoney(outstanding)}
          icon={<TrendingDownIcon />}
          tone={outstanding > 0 ? "bad" : "good"}
          hint="Still to be paid for this month"
        />
        <StatCard
          label="Total arrears"
          value={formatMoney(arrears)}
          icon={<CalendarClockIcon />}
          tone={arrears > 0 ? "warn" : undefined}
          hint={`All unpaid fees up to ${formatMonth(monthStart)}`}
        />
        <StatCard label="Discounts given" value={formatMoney(n(s.discounts_given))} icon={<BadgePercentIcon />} hint="Taken off this month's fees" />
        <LinkCard href="/discounts">
          <StatCard
            label="Discounts awaiting approval"
            value={pending}
            icon={<BadgePercentIcon />}
            tone={pending > 0 ? "warn" : undefined}
            hint={pending > 0 ? (isAdmin ? "Tap to review" : "Waiting for an admin") : "Nothing pending"}
          />
        </LinkCard>
        <LinkCard href="/stock?show=low">
          <StatCard
            label="Low-stock items"
            value={lowStock}
            icon={<PackageIcon />}
            tone={lowStock > 0 ? "warn" : undefined}
            hint={lowStock > 0 ? "Tap to see what to reorder" : "Stock levels are fine"}
          />
        </LinkCard>
      </div>

      <Card size="sm" className="mt-3">
        <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className="font-medium">Fee status for {formatMonth(monthStart)}:</span>
          <StatusCount color="bg-emerald-500" label="Paid" value={n(s.paid_count)} />
          <StatusCount color="bg-amber-500" label="Partially paid" value={n(s.partial_count)} />
          <StatusCount color="bg-red-500" label="Unpaid" value={n(s.unpaid_count)} />
          {records === 0 ? (
            <span className="text-muted-foreground">
              No fees generated for this month yet.{" "}
              {isStaff ? (
                <Link href="/fees" className="font-medium text-foreground underline underline-offset-4">
                  Generate fees
                </Link>
              ) : null}
            </span>
          ) : null}
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Last 6 months</CardTitle>
            <CardDescription>Fees expected vs collected each month</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart data={trend} />
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-muted-foreground">Show as table</summary>
              <table className="mt-2 w-full text-left tabular-nums">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-1 font-medium">Month</th>
                    <th className="py-1 text-right font-medium">Expected</th>
                    <th className="py-1 text-right font-medium">Collected</th>
                  </tr>
                </thead>
                <tbody>
                  {trend.map((t) => (
                    <tr key={t.month} className="border-t">
                      <td className="py-1">{formatMonth(t.month)}</td>
                      <td className="py-1 text-right">{formatMoney(t.expected)}</td>
                      <td className="py-1 text-right">{formatMoney(t.collected)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </CardContent>
        </Card>

        <div className="grid content-start gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Highest dues</CardTitle>
              <CardDescription>Students who owe the most (all months)</CardDescription>
            </CardHeader>
            <CardContent>
              {topStudents.length ? (
                <ul className="divide-y">
                  {topStudents.map((st) => (
                    <li key={st.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <Link href={`/students/${st.id}`} className="block truncate font-medium hover:underline">
                          {st.full_name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {st.student_code} · {st.unpaid_months} unpaid {st.unpaid_months === 1 ? "month" : "months"}
                        </p>
                      </div>
                      <span className="shrink-0 font-medium text-red-700 tabular-nums dark:text-red-400">{formatMoney(st.outstanding)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CircleCheckIcon className="size-4 text-emerald-600" /> No dues — everyone is paid up.
                </p>
              )}
              {topStudents.length ? (
                <Link href="/reports?report=outstanding" className={cn(buttonVariants({ variant: "link", size: "sm" }), "mt-2 px-0")}>
                  See all dues
                </Link>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Low stock</CardTitle>
              <CardDescription>Items at or below their reorder level</CardDescription>
            </CardHeader>
            <CardContent>
              {lowItems.length ? (
                <ul className="divide-y">
                  {lowItems.map((it) => (
                    <li key={it.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{it.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {it.sku} · reorder at {it.reorder_level}
                        </p>
                      </div>
                      <span className="shrink-0 font-medium tabular-nums">
                        {it.balance} {it.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CircleCheckIcon className="size-4 text-emerald-600" /> All items are well stocked.
                </p>
              )}
              {lowItems.length ? (
                <Link href="/stock?show=low" className={cn(buttonVariants({ variant: "link", size: "sm" }), "mt-2 px-0")}>
                  Open stock
                </Link>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function LinkCard({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="block rounded-xl transition-shadow outline-none hover:ring-2 hover:ring-ring/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  );
}

function StatusCount({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={cn("size-2.5 rounded-full", color)} aria-hidden />
      {label} <span className="font-semibold tabular-nums">{value}</span>
    </span>
  );
}

function GetStarted({ isAdmin, isStaff }: { isAdmin: boolean; isStaff: boolean }) {
  const steps = [
    {
      title: "Set your fees",
      body: "Check the training types (Regular, Special…) and their monthly fees.",
      href: isAdmin ? "/settings" : null,
      cta: "Open Settings",
      note: isAdmin ? null : "Ask an admin to do this.",
    },
    {
      title: "Add your students",
      body: "Enter each student with their father/guardian's phone number and training type.",
      href: isStaff ? "/students/new" : null,
      cta: "Add a student",
      note: isStaff ? null : "Ask staff or an admin to do this.",
    },
    {
      title: "Generate monthly fees",
      body: "Each month, create the fee records for all active students, then record payments as they come in.",
      href: isStaff ? "/fees" : null,
      cta: "Go to Fees",
      note: isStaff ? null : "Ask staff or an admin to do this.",
    },
  ];
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Get started</CardTitle>
        <CardDescription>Three quick steps and your dashboard will fill up.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-4">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <div className="grid gap-1">
                <p className="font-medium">{step.title}</p>
                <p className="text-sm text-muted-foreground">{step.body}</p>
                {step.href ? (
                  <Link href={step.href} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-fit")}>
                    {step.cta}
                  </Link>
                ) : (
                  <p className="text-xs text-muted-foreground">{step.note}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
