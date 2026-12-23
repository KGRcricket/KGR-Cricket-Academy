import Link from "next/link";
import { BadgePercentIcon, CalendarCheckIcon, PackageIcon, ReceiptTextIcon, UserPlusIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { loadFinderStudents } from "@/components/shell/finder-data";
import { StudentFinder } from "@/components/shell/student-finder";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SESSION_LABEL, SESSIONS } from "@/lib/attendance";
import type { DayCounts } from "@/lib/attendance-data";
import type { DashboardSummary, VPayment } from "@/lib/database.types";
import { formatDayLong, formatMoney, formatMonth, greeting, PAYMENT_MODE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { attendanceNote, FeesNotCreated, LowStock, n, plural, Totals, totalsBy } from "./parts";

const TASKS = [
  { href: "/students/new", label: "Add a student", icon: UserPlusIcon },
  { href: "/stock", label: "Give or sell kit", icon: PackageIcon },
  { href: "/fees/payments", label: "Find a receipt", icon: ReceiptTextIcon },
  { href: "/discounts", label: "Ask for a discount", icon: BadgePercentIcon },
];

/** Staff: serve the person at the desk. Find the student, take the payment, hand over the receipt. */
export async function StaffHome({
  summary: s,
  month,
  today,
  firstName,
  userId,
  notice,
  lowItems,
  todayPayments,
  attendance,
}: {
  summary: DashboardSummary;
  month: string;
  today: string;
  firstName: string;
  userId: string;
  notice: React.ReactNode;
  lowItems: { id: string; name: string; balance: number }[];
  todayPayments: VPayment[];
  attendance: DayCounts;
}) {
  const students = await loadFinderStudents();
  const mine = todayPayments.filter((p) => p.recorded_by === userId);
  const mineTotal = mine.reduce((sum, p) => sum + n(p.amount), 0);
  const others = todayPayments.reduce((sum, p) => sum + n(p.amount), 0) - mineTotal;

  return (
    <>
      <PageHeader title={firstName ? `${greeting()}, ${firstName}` : greeting()} description={formatDayLong(today)} />
      {notice}
      {n(s.fee_records_count) === 0 ? <FeesNotCreated month={month} canCreate /> : null}

      <nav aria-label="Everyday tasks" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Link
          href="/attendance"
          className="flex min-h-16 items-center gap-3 rounded-xl border border-primary bg-accent px-4 py-3 text-accent-foreground outline-none hover:bg-accent/70 focus-visible:ring-3 focus-visible:ring-ring/50 max-lg:col-span-2"
        >
          <CalendarCheckIcon className="size-6 shrink-0" />
          <span>
            <span className="block text-base leading-tight font-semibold">Mark attendance</span>
            <span className="block text-sm">
              {SESSIONS.map((s) => (
                <span key={s} className="block">
                  {SESSION_LABEL[s]}: {attendanceNote(attendance?.[s]).toLowerCase()}
                </span>
              ))}
            </span>
          </span>
        </Link>
        {TASKS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="flex min-h-16 items-center gap-3 rounded-xl border bg-card px-4 py-3 text-base leading-tight font-semibold transition-colors outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <t.icon className="size-6 shrink-0 text-primary" />
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Who is paying?</CardTitle>
          </CardHeader>
          <CardContent>
            <StudentFinder students={students} today={today} canPay />
          </CardContent>
        </Card>

        <div className="grid content-start gap-6 xl:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle>You received today</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div>
                <p className="text-4xl font-bold tabular-nums">{formatMoney(mineTotal)}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mine.length ? plural(mine.length, "payment") : "No payments yet today"}
                  {others > 0 ? ` · others received ${formatMoney(others)}` : ""}
                </p>
              </div>
              {mine.length ? (
                <>
                  <Totals title="Check this against your cash and UPI" rows={totalsBy(mine, "mode")} />
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground">Latest receipts</p>
                    <ul className="divide-y">
                      {mine.slice(0, 4).map((p) => (
                        <li key={p.id}>
                          <Link href={`/fees/receipt/${p.id}`} className="-mx-2 flex min-h-14 items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted">
                            <span className="min-w-0">
                              <span className="block truncate text-base font-semibold">{p.student_name}</span>
                              <span className="block text-sm text-muted-foreground">
                                {formatMonth(p.fee_month)} · {PAYMENT_MODE_LABEL[p.mode] ?? p.mode}
                              </span>
                            </span>
                            <span className="text-base font-semibold tabular-nums">{formatMoney(p.amount)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : null}
              <Link href={`/fees/payments?from=${today}&to=${today}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
                See today&apos;s receipts
              </Link>
            </CardContent>
          </Card>

          {lowItems.length ? (
            <Card>
              <CardHeader>
                <CardTitle>Running low</CardTitle>
              </CardHeader>
              <CardContent>
                <LowStock items={lowItems} />
              </CardContent>
            </Card>
          ) : null}

          {n(s.pending_discounts) > 0 ? (
            <Link href="/discounts?status=pending" className="rounded-xl border bg-card p-4 text-base font-semibold hover:border-primary">
              {plural(n(s.pending_discounts), "discount request")} waiting for an admin
            </Link>
          ) : null}
        </div>
      </div>
    </>
  );
}
