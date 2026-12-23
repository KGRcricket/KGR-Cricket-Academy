import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgePercentIcon, ClockIcon, ImageUpIcon, IndianRupeeIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatDate, formatMoney, formatMonth } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getPortalData } from "../data";
import { EmptyState, Panel, PortalTitle, ProgressBar, StatusPill } from "../ui";

export const metadata: Metadata = { title: "My fees" };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "due", label: "Due" },
  { key: "paid", label: "Paid" },
] as const;

export default async function PortalFees({ searchParams }: PageProps<"/portal/fees">) {
  const { student, fees, discounts, proofs } = await getPortalData();
  if (!student) notFound();
  const sp = await searchParams;
  const show = FILTERS.some((f) => f.key === sp.show) ? (sp.show as string) : "all";

  const list = fees.filter((f) => (show === "due" ? f.outstanding > 0 : show === "paid" ? f.status === "paid" : true));
  const totalPayable = fees.reduce((s, f) => s + Number(f.payable), 0);
  const totalPaid = fees.reduce((s, f) => s + Number(f.amount_paid), 0);

  return (
    <>
      <PortalTitle title="My fees" subtitle={`${student.training_type} training · ${formatMoney(student.monthly_fee)} per month`} />

      <div className="mb-5 grid grid-cols-3 gap-3">
        {[
          { label: "Due now", value: formatMoney(student.outstanding), tone: student.outstanding > 0 ? "text-red-700" : "text-emerald-700" },
          { label: "Paid", value: formatMoney(totalPaid), tone: "" },
          { label: "Total fees", value: formatMoney(totalPayable), tone: "" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border bg-card p-3 md:p-4">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className={cn("mt-1 text-lg font-bold tabular-nums md:text-xl", s.tone)}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 inline-flex rounded-full border bg-card p-1" role="tablist" aria-label="Filter fees">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "all" ? "/portal/fees" : `/portal/fees?show=${f.key}`}
            role="tab"
            aria-selected={show === f.key}
            className={cn(
              "rounded-full flex min-h-10 items-center px-5 text-sm font-semibold transition-colors",
              show === f.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<IndianRupeeIcon />}
            title={show === "due" ? "Nothing due" : "No fees here yet"}
            text={show === "due" ? "All your fees are paid." : "Monthly fees appear here once the academy adds them."}
          />
        </Panel>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((f) => {
            const proof = proofs.find((p) => p.fee_record_id === f.id); // the newest
            return (
            <article key={f.id} className="flex flex-col rounded-2xl border bg-card p-4 md:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{formatMonth(f.fee_month)}</h2>
                <StatusPill status={f.status} />
              </div>
              <dl className="grid grid-cols-2 gap-y-1.5 text-sm">
                <dt className="text-muted-foreground">Fee</dt>
                <dd className="text-right tabular-nums">{formatMoney(f.base_fee)}</dd>
                {f.discount_amount > 0 ? (
                  <>
                    <dt className="text-muted-foreground">Discount</dt>
                    <dd className="text-right text-emerald-700 tabular-nums">−{formatMoney(f.discount_amount)}</dd>
                  </>
                ) : null}
                <dt className="text-muted-foreground">Paid</dt>
                <dd className="text-right tabular-nums">{formatMoney(f.amount_paid)}</dd>
                <dt className="font-medium">Still due</dt>
                <dd className={cn("text-right font-semibold tabular-nums", f.outstanding > 0 && "text-red-700")}>{formatMoney(f.outstanding)}</dd>
              </dl>
              <ProgressBar className="mt-3" value={f.amount_paid} max={f.payable} />
              {f.outstanding > 0 && f.due_date ? (
                <p className="mt-2 text-sm text-muted-foreground">Please pay by {formatDate(f.due_date)}</p>
              ) : null}
              {proof?.status === "waiting" ? (
                <Link
                  href={`/portal/fees/${f.id}`}
                  className="mt-4 flex min-h-11 items-center gap-3 rounded-xl bg-amber-50 px-3 py-2 text-base text-amber-900 outline-none hover:bg-amber-100 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <ClockIcon className="size-5 shrink-0" />
                  <span>
                    <span className="block font-semibold">The academy is checking your payment</span>
                    <span className="block text-sm">
                      {formatMoney(proof.amount)} · see your screenshot
                    </span>
                  </span>
                </Link>
              ) : f.outstanding > 0 ? (
                <div className="mt-auto pt-4">
                  {proof?.status === "rejected" ? (
                    <p className="mb-3 text-base text-red-700">
                      <strong>Screenshot not accepted.</strong> {proof.reject_reason}
                    </p>
                  ) : null}
                  <Link href={`/portal/fees/${f.id}`} className={cn(buttonVariants(), "w-full")}>
                    <ImageUpIcon /> {proof?.status === "rejected" ? "Send another screenshot" : "I paid: send screenshot"}
                  </Link>
                </div>
              ) : null}
            </article>
            );
          })}
        </div>
      )}

      <Panel title="My discounts" className="mt-5">
        {discounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No discounts.</p>
        ) : (
          <ul className="grid gap-2">
            {discounts.map((d) => (
              <li key={d.id} className="flex items-center gap-3 rounded-xl bg-accent/60 p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card text-primary">
                  <BadgePercentIcon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{d.discount_type === "percent" ? `${d.value}%` : formatMoney(d.value)} off</span>
                  <span className="block text-xs text-muted-foreground">
                    {d.from_month === d.to_month ? formatMonth(d.from_month) : `${formatMonth(d.from_month)} – ${formatMonth(d.to_month)}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
