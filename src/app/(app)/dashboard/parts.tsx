import Link from "next/link";
import { ChevronRightIcon, CircleCheckIcon, PackageIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardSummary, VPayment } from "@/lib/database.types";
import { formatMoney, formatMonth, PAYMENT_MODE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TrendChart } from "./trend-chart-lazy";

export const n = (v: unknown) => Number(v ?? 0) || 0;
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** One headline number. The whole tile opens the page behind it. */
export function Figure({
  href,
  label,
  value,
  note,
  tone,
  percent,
}: {
  href: string;
  label: string;
  value: string;
  note: React.ReactNode;
  tone?: "good" | "bad";
  /** Draws a bar under the number. */
  percent?: number;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-xl border bg-card p-4 transition-colors md:p-5 outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex items-start justify-between gap-2 text-sm font-medium text-muted-foreground md:text-base">
        {label}
        <ChevronRightIcon className="size-5 shrink-0 transition-transform max-md:hidden group-hover:translate-x-0.5" />
      </span>
      <span className={cn("mt-1 text-2xl font-bold tabular-nums sm:text-3xl xl:text-4xl", tone === "bad" && "text-red-700", tone === "good" && "text-emerald-700")}>{value}</span>
      {percent !== undefined ? (
        <span className="mt-2 block h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <span className="block h-full rounded-full bg-emerald-600" style={{ width: `${percent}%` }} />
        </span>
      ) : null}
      <span className="mt-2 text-sm text-muted-foreground">{note}</span>
    </Link>
  );
}

export function receivedPercent(s: DashboardSummary) {
  return n(s.expected) > 0 ? Math.min(100, Math.round((n(s.collected) / n(s.expected)) * 100)) : 0;
}

/** Shown when the month has no fees yet. */
export function FeesNotCreated({ month, canCreate }: { month: string; canCreate: boolean }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
      <p className="text-base font-semibold">Fees for {formatMonth(`${month}-01`)} have not been created yet.</p>
      {canCreate ? (
        <Link href={`/fees?month=${month}`} className={buttonVariants()}>
          Create fees
        </Link>
      ) : null}
    </div>
  );
}

/** Six months of fees, with how this month stands underneath. */
export function FeesCard({ summary: s, month, className }: { summary: DashboardSummary; month: string; className?: string }) {
  const trend = (s.trend ?? []).map((t) => ({ month: t.month, expected: n(t.expected), collected: n(t.collected) }));
  const counts = [
    { status: "paid", label: "Paid", value: n(s.paid_count), className: "bg-emerald-50 text-emerald-800" },
    { status: "partial", label: "Part paid", value: n(s.partial_count), className: "bg-amber-50 text-amber-900" },
    { status: "unpaid", label: "Not paid", value: n(s.unpaid_count), className: "bg-red-50 text-red-800" },
  ];
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Fees, last 6 months</CardTitle>
        <CardDescription>What was expected and what was received</CardDescription>
      </CardHeader>
      <CardContent>
        <TrendChart data={trend} />
        {n(s.fee_records_count) > 0 ? (
          <div className="mt-4 border-t pt-4">
            <p className="mb-2 text-sm font-semibold text-muted-foreground">Students in {formatMonth(`${month}-01`)}</p>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {counts.map((c) => (
                <Link
                  key={c.status}
                  href={`/fees?month=${month}&status=${c.status}`}
                  className={cn("rounded-lg px-3 py-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50", c.className)}
                >
                  <span className="block text-2xl font-bold tabular-nums">{c.value}</span>
                  <span className="text-sm font-semibold">{c.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
        <details className="mt-3 text-sm">
          <summary className="min-h-10 cursor-pointer py-2 font-medium text-primary">Show the numbers</summary>
          <table className="mt-2 w-full text-left tabular-nums">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2 font-medium">Month</th>
                <th className="py-2 text-right font-medium">Expected</th>
                <th className="py-2 text-right font-medium">Received</th>
              </tr>
            </thead>
            <tbody>
              {trend.map((t) => (
                <tr key={t.month} className="border-t">
                  <td className="py-2">{formatMonth(t.month)}</td>
                  <td className="py-2 text-right">{formatMoney(t.expected)}</td>
                  <td className="py-2 text-right">{formatMoney(t.collected)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </CardContent>
    </Card>
  );
}

export type Debtor = { id: string; full_name: string; outstanding: number; unpaid_months: number };

export function OwesMost({ students, className }: { students: Debtor[]; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Who owes the most</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {students.length ? (
          <>
            <ul className="divide-y">
              {students.map((st) => (
                <li key={st.id}>
                  <Link href={`/students/${st.id}`} className="-mx-2 flex min-h-14 items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted">
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-base leading-tight font-semibold">{st.full_name}</span>
                      <span className="block text-sm text-muted-foreground">{plural(st.unpaid_months, "month")} not fully paid</span>
                    </span>
                    <span className="shrink-0 text-base font-semibold text-red-700 tabular-nums">{formatMoney(st.outstanding)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-3">
              <Link href="/reports?report=outstanding" className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
                See everyone who owes
              </Link>
            </div>
          </>
        ) : (
          <AllClear>Everyone is paid up.</AllClear>
        )}
      </CardContent>
    </Card>
  );
}

export function AllClear({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-base">
      <CircleCheckIcon className="size-5 shrink-0 text-emerald-700" /> {children}
    </p>
  );
}

/** Adds up payments by a label, biggest first. */
export function totalsBy(payments: Pick<VPayment, "amount" | "mode" | "recorded_by_name">[], key: "mode" | "recorded_by_name") {
  const totals = new Map<string, number>();
  for (const p of payments) {
    const label = key === "mode" ? (PAYMENT_MODE_LABEL[p.mode] ?? p.mode) : p.recorded_by_name || "Unknown user";
    totals.set(label, (totals.get(label) ?? 0) + n(p.amount));
  }
  return [...totals].sort((a, b) => b[1] - a[1]);
}

export function Totals({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <div>
      <p className="text-sm font-semibold text-muted-foreground">{title}</p>
      <dl className="divide-y">
        {rows.map(([label, amount]) => (
          <div key={label} className="flex min-h-10 items-center justify-between gap-3">
            <dt className="truncate text-base">{label}</dt>
            <dd className="text-base font-semibold tabular-nums">{formatMoney(amount)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function LowStock({ items }: { items: { id: string; name: string; balance: number }[] }) {
  return (
    <ul className="divide-y">
      {items.map((it) => (
        <li key={it.id}>
          <Link href={`/stock/${it.id}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2 hover:bg-muted">
            <PackageIcon className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-base">{it.name}</span>
            <span className="text-base font-semibold text-red-700 tabular-nums">{it.balance} left</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export type DayCounts = { present: number; absent: number } | null;

/** Attendance of one day in a few words. */
export function attendanceNote(counts: DayCounts, activeStudents: number) {
  const marked = counts ? counts.present + counts.absent : 0;
  if (!counts || !marked) return "Not marked yet";
  const rest = Math.max(0, activeStudents - marked);
  return `${counts.absent} absent${rest ? `, ${rest} not marked` : ""}`;
}
