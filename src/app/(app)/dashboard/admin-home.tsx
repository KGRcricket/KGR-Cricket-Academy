import Link from "next/link";
import { MonthPicker } from "@/components/month-picker";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SESSION_LABEL, SESSIONS } from "@/lib/attendance";
import type { DayCounts } from "@/lib/attendance-data";
import type { AuditLogRow, DashboardSummary, Json, VDiscount, VPayment } from "@/lib/database.types";
import { formatDate, formatDayLong, formatMoney, formatMonth } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { TABLES } from "../audit/labels";
import { DecideDiscountDialog } from "../discounts/discount-dialogs";
import { discountValueLabel, monthRangeLabel } from "../discounts/format";
import { AllClear, attendanceNote, FeesCard, FeesNotCreated, Figure, LowStock, n, OwesMost, plural, receivedPercent, Totals, totalsBy, type Debtor } from "./parts";

/** What an activity entry was about, in a few words: a name, a receipt number, an amount. */
function subject(data: Json | null) {
  const d = data && typeof data === "object" && !Array.isArray(data) ? data : {};
  const text = d.full_name ?? d.receipt_no ?? d.name ?? d.reason;
  const amount = typeof d.receipt_no === "string" ? ` · ${formatMoney(n(d.amount))}` : "";
  return typeof text === "string" && text ? `${text}${amount}` : null;
}

function activityTitle(row: AuditLogRow) {
  const what = TABLES[row.table_name] ?? row.table_name;
  const after = row.new_data && typeof row.new_data === "object" && !Array.isArray(row.new_data) ? row.new_data : {};
  if (row.table_name === "payments" && row.action === "INSERT") return "Payment received";
  if (row.table_name === "discounts" && row.action === "INSERT") return "Discount requested";
  if (row.table_name === "discounts" && typeof after.status === "string") return `Discount ${after.status}`;
  if (after.voided === true) return `${what} cancelled`;
  return `${what} ${{ INSERT: "added", UPDATE: "changed", DELETE: "deleted" }[row.action] ?? row.action}`;
}

/** Admin: money, decisions to make, and who did what. */
export async function AdminHome({
  summary: s,
  month,
  today,
  notice,
  debtors,
  lowItems,
  todayPayments,
  attendance,
}: {
  summary: DashboardSummary;
  month: string;
  today: string;
  notice: React.ReactNode;
  debtors: Debtor[];
  lowItems: { id: string; name: string; balance: number }[];
  todayPayments: VPayment[];
  attendance: DayCounts;
}) {
  const supabase = await createClient();
  const [{ data: requests }, { data: activity }, { data: people }] = await Promise.all([
    supabase.from("v_discounts").select("*").eq("status", "pending").order("requested_at").limit(3),
    // Fee rows change with every payment, so leave them out here. The activity log has everything.
    supabase.from("audit_log").select("*").neq("table_name", "fee_records").order("changed_at", { ascending: false }).limit(6),
    supabase.from("profiles").select("id, full_name, email"),
  ]);
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "Unknown user"]));
  const monthName = formatMonth(`${month}-01`);
  const receivedToday = todayPayments.reduce((sum, p) => sum + n(p.amount), 0);
  const pending = n(s.pending_discounts);

  return (
    <>
      <PageHeader title="Academy overview" description={formatDayLong(today)} actions={<MonthPicker value={month} />} />
      {notice}
      {n(s.fee_records_count) === 0 ? <FeesNotCreated month={month} canCreate /> : null}

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <Figure
          href={`/fees?month=${month}`}
          label={`Received, ${monthName}`}
          value={formatMoney(n(s.collected))}
          percent={receivedPercent(s)}
          note={`${receivedPercent(s)}% of ${formatMoney(n(s.expected))}${n(s.discounts_given) > 0 ? `, after ${formatMoney(n(s.discounts_given))} discount` : ""}`}
        />
        <Figure
          href="/reports?report=outstanding"
          label="Still due in total"
          value={formatMoney(n(s.total_arrears))}
          tone={n(s.total_arrears) > 0 ? "bad" : "good"}
          note={`${formatMoney(n(s.outstanding))} of it is for ${monthName}`}
        />
        <Figure
          href={`/fees/payments?from=${today}&to=${today}`}
          label="Received today"
          value={formatMoney(receivedToday)}
          note={todayPayments.length ? plural(todayPayments.length, "payment") : "No payments yet today"}
        />
        <Figure
          href="/students"
          label="Active students"
          value={String(n(s.active_students))}
          note={(s.by_training_type ?? []).map((t) => `${n(t.count)} ${t.name}`).join(", ")}
        />
      </div>

      {/* Each column keeps its own height, so a quiet day leaves no stretched, empty cards. On a phone, what needs doing comes first. */}
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-12">
        <div className="grid gap-6 max-xl:order-first xl:order-last xl:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Waiting for your approval</CardTitle>
            </CardHeader>
            <CardContent>
              {requests?.length ? (
                <>
                  <ul className="divide-y">
                    {requests.map((d) => (
                      <Request key={d.id} discount={d} />
                    ))}
                  </ul>
                  {pending > requests.length ? (
                    <Link href="/discounts?status=pending" className={cn(buttonVariants({ variant: "outline" }), "mt-2 w-full")}>
                      See all {pending} requests
                    </Link>
                  ) : null}
                </>
              ) : (
                <AllClear>Nothing to approve.</AllClear>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Attendance today</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3">
              <dl className="grid gap-1.5">
                {SESSIONS.map((s) => (
                  <div key={s} className="flex flex-wrap items-baseline gap-x-3">
                    <dt className="w-20 text-lg font-bold">{SESSION_LABEL[s]}</dt>
                    <dd className="text-base text-muted-foreground tabular-nums">{attendanceNote(attendance?.[s])}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/attendance" className={buttonVariants({ variant: "outline" })}>
                Open attendance
              </Link>
            </CardContent>
          </Card>

          {todayPayments.length ? (
            <Card>
              <CardHeader>
                <CardTitle>Money received today</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                  <Totals title="How it was paid" rows={totalsBy(todayPayments, "mode")} />
                  <Totals title="Who took it" rows={totalsBy(todayPayments, "recorded_by_name")} />
                </div>
              </CardContent>
            </Card>
          ) : null}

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

          <OwesMost students={debtors} />
        </div>

        <div className="grid gap-6 xl:col-span-7">
          <FeesCard summary={s} month={month} />

          <Card>
            <CardHeader>
              <CardTitle>Latest activity</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              {activity?.length ? (
                <ul className="divide-y">
                  {activity.map((a) => {
                    const about = subject(a.new_data ?? a.old_data);
                    return (
                      <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
                        <span className="min-w-0">
                          <span className="text-base font-semibold">{activityTitle(a)}</span>
                          {about ? <span className="text-base text-muted-foreground"> · {about}</span> : null}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {a.changed_by ? (names.get(a.changed_by) ?? "Unknown user") : "System"}, {formatDate(a.changed_at)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-base text-muted-foreground">Nothing yet.</p>
              )}
              <div className="mt-auto pt-3">
                <Link href="/audit" className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
                  Open the activity log
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Request({ discount: d }: { discount: VDiscount }) {
  const value = discountValueLabel(d.discount_type, d.value);
  const months = monthRangeLabel(d.from_month, d.to_month);
  const summary = `${value} off for ${d.student_name}, ${months}`;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-base font-semibold">
          {value} off for {d.student_name}
        </p>
        <p className="text-sm text-muted-foreground">
          {months} · {d.reason}
          {d.requested_by_name ? ` · asked by ${d.requested_by_name}` : ""}
        </p>
      </div>
      <div className="flex gap-2">
        <DecideDiscountDialog id={d.id} approve summary={summary} />
        <DecideDiscountDialog id={d.id} approve={false} summary={summary} />
      </div>
    </li>
  );
}
