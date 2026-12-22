import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightIcon, CalendarIcon, IndianRupeeIcon, PartyPopperIcon, ReceiptTextIcon, ShirtIcon, UserRoundIcon } from "lucide-react";
import { ACADEMY_TZ, currentMonthKey, formatDate, formatMoney, formatMonth, PAYMENT_MODE_LABEL } from "@/lib/format";
import { getPortalData } from "./data";
import { LinkRow, Panel, ProgressBar, StatusPill } from "./ui";

export const metadata: Metadata = { title: "Home" };

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { timeZone: ACADEMY_TZ, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default async function PortalHome() {
  const { student, fees, payments, kit } = await getPortalData();
  if (!student) notFound();

  const firstName = student.full_name.split(/\s+/)[0];
  const due = fees.filter((f) => f.outstanding > 0).sort((a, b) => a.fee_month.localeCompare(b.fee_month));
  const thisMonth = fees.find((f) => f.fee_month.startsWith(currentMonthKey()));
  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const nextDue = due[0];

  return (
    <>
      <div className="mb-5">
        <p className="text-sm text-muted-foreground">{greeting()},</p>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{firstName} 👋</h1>
      </div>

      {/* Hero: what do I owe right now? */}
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--portal-pitch),var(--portal-pitch-2))] p-5 text-white shadow-lg md:p-7">
        <div aria-hidden className="pointer-events-none absolute -top-10 -right-10 size-44 rounded-full border-[14px] border-white/10" />
        <div aria-hidden className="pointer-events-none absolute right-16 -bottom-16 size-32 rounded-full border-[10px] border-white/10" />
        {student.outstanding > 0 ? (
          <>
            <p className="text-sm text-white/80">Amount due</p>
            <p className="mt-1 text-4xl font-bold tabular-nums md:text-5xl">{formatMoney(student.outstanding)}</p>
            <p className="mt-2 text-sm text-white/85">
              For {due.map((f) => formatMonth(f.fee_month)).join(", ")}
              {nextDue?.due_date ? ` · due by ${formatDate(nextDue.due_date)}` : ""}
            </p>
            <p className="mt-4 max-w-md text-xs text-white/75">Please pay at the academy office (cash, UPI or bank transfer). Your receipt will appear here.</p>
          </>
        ) : (
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15">
              <PartyPopperIcon className="size-6" />
            </span>
            <div>
              <p className="text-2xl font-bold md:text-3xl">All paid up!</p>
              <p className="mt-1 text-sm text-white/85">Nothing is due right now. Thank you.</p>
            </div>
          </div>
        )}
        <Link
          href="/portal/fees"
          className="relative mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[var(--portal-pitch)] hover:bg-white/90"
        >
          View my fees <ArrowRightIcon className="size-4" />
        </Link>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-5">
          {/* This month */}
          <Panel title={`This month · ${formatMonth(currentMonthKey() + "-01")}`}>
            {thisMonth ? (
              <div className="grid gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted-foreground">
                    {formatMoney(thisMonth.amount_paid)} paid of {formatMoney(thisMonth.payable)}
                  </span>
                  <StatusPill status={thisMonth.status} />
                </div>
                <ProgressBar value={thisMonth.amount_paid} max={thisMonth.payable} />
                {thisMonth.discount_amount > 0 ? (
                  <p className="text-xs text-muted-foreground">Includes a discount of {formatMoney(thisMonth.discount_amount)}.</p>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">This month&apos;s fee hasn&apos;t been added yet.</p>
            )}
          </Panel>

          {/* Recent receipts */}
          <Panel
            title="Recent receipts"
            action={
              <Link href="/portal/payments" className="text-sm font-medium text-primary hover:underline">
                See all
              </Link>
            }
          >
            {payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payments yet.</p>
            ) : (
              <div className="-mx-2 grid">
                {payments.slice(0, 3).map((p) => (
                  <LinkRow
                    key={p.id}
                    href={`/portal/receipt/${p.id}`}
                    icon={<ReceiptTextIcon />}
                    title={`${formatMonth(p.fee_month)} fee`}
                    subtitle={`${formatDate(p.paid_on)} · ${PAYMENT_MODE_LABEL[p.mode] ?? p.mode} · ${p.receipt_no}`}
                    end={formatMoney(p.amount)}
                  />
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="grid content-start gap-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Monthly fee</p>
              <p className="mt-1 text-xl font-bold tabular-nums">{formatMoney(student.monthly_fee)}</p>
              <p className="text-xs text-muted-foreground">{student.training_type}</p>
            </div>
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Total paid</p>
              <p className="mt-1 text-xl font-bold tabular-nums">{formatMoney(totalPaid)}</p>
              <p className="text-xs text-muted-foreground">{payments.length} payment(s)</p>
            </div>
          </div>

          <Panel title="Quick links">
            <div className="-mx-2 grid">
              <LinkRow href="/portal/fees" icon={<IndianRupeeIcon />} title="My fees" subtitle="Month by month" />
              <LinkRow href="/portal/payments" icon={<ReceiptTextIcon />} title="Receipts" subtitle="Print or save as PDF" />
              <LinkRow href="/portal/kit" icon={<ShirtIcon />} title="Kit & items" subtitle={`${kit.length} item(s)`} />
              <LinkRow href="/portal/profile" icon={<UserRoundIcon />} title="My profile" subtitle="Details & password" />
            </div>
          </Panel>

          <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
            <CalendarIcon className="size-3.5" /> Joined {formatDate(student.join_date)} · {student.student_code}
          </p>
        </div>
      </div>
    </>
  );
}
