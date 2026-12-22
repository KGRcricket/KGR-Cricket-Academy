import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireRole } from "@/lib/auth";
import type { PaymentMode } from "@/lib/database.types";
import { currentMonthKey, formatDate, formatMoney, PAYMENT_MODE_LABEL, todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { PAYMENT_MODES } from "../schema";
import { PaymentsTable } from "./payments-table";

export const metadata: Metadata = { title: "Payment log" };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function PaymentsPage({ searchParams }: PageProps<"/fees/payments">) {
  await requireRole("viewer");
  const sp = await searchParams;

  const today = todayISO();
  let from = typeof sp.from === "string" && DATE.test(sp.from) ? sp.from : `${currentMonthKey()}-01`;
  let to = typeof sp.to === "string" && DATE.test(sp.to) ? sp.to : today;
  if (from > to) [from, to] = [to, from];
  const mode = PAYMENT_MODES.find((m) => m === sp.mode) as PaymentMode | undefined;
  const showVoided = sp.voided === "1";

  const supabase = await createClient();
  let query = supabase
    .from("v_payments")
    .select("*")
    .gte("paid_on", from)
    .lte("paid_on", to)
    .order("paid_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (mode) query = query.eq("mode", mode);
  if (!showVoided) query = query.eq("voided", false);
  const { data, error } = await query;

  const payments = data ?? [];
  const live = payments.filter((p) => !p.voided);
  const total = live.reduce((t, p) => t + Number(p.amount), 0);
  const byMode = PAYMENT_MODES.map((m) => {
    const rows = live.filter((p) => p.mode === m);
    return { mode: m, count: rows.length, total: rows.reduce((t, p) => t + Number(p.amount), 0) };
  }).filter((r) => r.count > 0);

  const link = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const next = { from, to, mode, voided: showVoided ? "1" : undefined, ...patch };
    Object.entries(next).forEach(([k, v]) => v && params.set(k, v));
    return `/fees/payments?${params.toString()}`;
  };

  return (
    <>
      <Link href="/fees" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-2 -ml-2")}>
        <ArrowLeftIcon /> Fees
      </Link>
      <PageHeader title="Payment log" description={`Payments received from ${formatDate(from)} to ${formatDate(to)}.`} />

      <form action="/fees/payments" className="mb-4 flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="from">From</Label>
          <Input id="from" name="from" type="date" defaultValue={from} max={today} className="w-40" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="to">To</Label>
          <Input id="to" name="to" type="date" defaultValue={to} max={today} className="w-40" />
        </div>
        {mode ? <input type="hidden" name="mode" value={mode} /> : null}
        {showVoided ? <input type="hidden" name="voided" value="1" /> : null}
        <Button type="submit" variant="secondary">
          Show
        </Button>
      </form>

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href={link({ mode: undefined })} className={buttonVariants({ variant: !mode ? "default" : "outline", size: "sm" })}>
          All modes
        </Link>
        {PAYMENT_MODES.map((m) => (
          <Link
            key={m}
            href={link({ mode: m })}
            className={buttonVariants({ variant: mode === m ? "default" : "outline", size: "sm" })}
          >
            {PAYMENT_MODE_LABEL[m]}
          </Link>
        ))}
        <span className="mx-1 hidden w-px bg-border sm:block" />
        <Link
          href={link({ voided: showVoided ? undefined : "1" })}
          className={buttonVariants({ variant: showVoided ? "secondary" : "ghost", size: "sm" })}
        >
          {showVoided ? "Hide voided" : "Show voided"}
        </Link>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load payments: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Total received" value={formatMoney(total)} hint={`${live.length} payments`} tone="good" />
            {byMode.map((r) => (
              <StatCard
                key={r.mode}
                label={PAYMENT_MODE_LABEL[r.mode]}
                value={formatMoney(r.total)}
                hint={`${r.count} payment${r.count === 1 ? "" : "s"}`}
              />
            ))}
          </div>
          <PaymentsTable payments={payments} filename={`payments-${from}-to-${to}`} />
        </>
      )}
    </>
  );
}
