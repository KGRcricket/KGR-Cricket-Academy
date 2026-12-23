import { notFound } from "next/navigation";
import { ImageIcon } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { BrandMark } from "@/components/brand-mark";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { BRAND_NAME } from "@/lib/brand";
import { formatDate, formatMoney, formatMonth, PAYMENT_MODE_LABEL } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { rupeesInWords } from "./amount-in-words";
import { PrintButton, PrintOnlyReceipt } from "./print-tools";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Loads and renders a receipt. Row-level security decides who may see it. */
export async function ReceiptView({ paymentId, backHref, backLabel }: { paymentId: string; backHref?: (feeRecordId: string) => string; backLabel: string }) {
  if (!UUID.test(paymentId)) notFound();

  const supabase = await createClient();
  const { data: payment, error } = await supabase.from("v_payments").select("*").eq("id", paymentId).maybeSingle();
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Could not load this receipt: {error.message}</AlertDescription>
      </Alert>
    );
  }
  if (!payment) notFound();

  const [{ data: fee }, { data: settings }, { data: paidSoFar }, { data: proof }] = await Promise.all([
    supabase
      .from("v_fee_records")
      .select("payable, guardian_name, training_type, status")
      .eq("id", payment.fee_record_id)
      .maybeSingle(),
    supabase.from("academy_settings").select("academy_name").maybeSingle(),
    // Live payments on this fee up to and including this one.
    supabase
      .from("payments")
      .select("amount")
      .eq("fee_record_id", payment.fee_record_id)
      .eq("voided", false)
      .lte("created_at", payment.created_at),
    // The screenshot this payment came from, for those allowed to see it.
    supabase.from("v_payment_proofs").select("id").eq("payment_id", payment.id).maybeSingle(),
  ]);

  const academyName = settings?.academy_name ?? BRAND_NAME;
  const paidTotal = (paidSoFar ?? []).reduce((t, p) => t + Number(p.amount), 0);
  const balanceAfter = fee ? Math.max(Number(fee.payable) - paidTotal, 0) : null;
  const amount = Number(payment.amount);

  return (
    <div className="mx-auto max-w-2xl">
      <PrintOnlyReceipt />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <BackLink href={backHref ? backHref(payment.fee_record_id) : "/"} className="mb-0">
          {backLabel}
        </BackLink>
        <span className="flex flex-wrap gap-2">
          {proof ? (
            <a href={`/payment-screenshot/${proof.id}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
              <ImageIcon /> Screenshot
            </a>
          ) : null}
          <PrintButton />
        </span>
      </div>

      <article className="paper relative overflow-hidden rounded-xl border bg-white p-6 text-zinc-900 shadow-sm sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {payment.voided ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 grid place-items-center text-[4rem] font-black tracking-widest text-red-600/20 select-none sm:text-[6rem] print:text-red-600/30"
            style={{ transform: "rotate(-24deg)" }}
          >
            CANCELLED
          </div>
        ) : null}

        <div className="flex flex-col gap-1 border-b border-zinc-300 pb-4 text-center">
          <BrandMark className="mx-auto mb-2 h-24" />
          <h1 className="text-2xl font-bold">{academyName}</h1>
          <p className="text-sm font-medium tracking-wide text-zinc-600 uppercase">Fee receipt</p>
        </div>

        {payment.voided ? (
          <p className="mt-4 rounded-md border border-red-300 bg-red-50 p-2 text-sm text-red-800">
            This receipt has been cancelled{payment.void_reason ? `: ${payment.void_reason}` : ""}.
          </p>
        ) : null}

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div>
            <dt className="text-zinc-500">Receipt no.</dt>
            <dd className="font-semibold">{payment.receipt_no}</dd>
          </div>
          <div className="text-right">
            <dt className="text-zinc-500">Date</dt>
            <dd className="font-semibold">{formatDate(payment.paid_on)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Student</dt>
            <dd className="font-semibold">
              {payment.student_name} <span className="font-normal text-zinc-500">({payment.student_code})</span>
            </dd>
          </div>
          <div className="text-right">
            <dt className="text-zinc-500">Fee for month</dt>
            <dd className="font-semibold">{formatMonth(payment.fee_month)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Parent / guardian</dt>
            <dd>{fee?.guardian_name ?? "—"}</dd>
          </div>
          <div className="text-right">
            <dt className="text-zinc-500">Training</dt>
            <dd>{fee?.training_type ?? "—"}</dd>
          </div>
        </dl>

        <div className="mt-6 rounded-lg border border-zinc-300 p-4">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm text-zinc-500">Amount received</span>
            <span className={cn("text-3xl font-bold tabular-nums", payment.voided && "line-through")}>
              {formatMoney(amount)}
            </span>
          </div>
          <p className="mt-1 text-right text-sm text-zinc-600 italic">{rupeesInWords(amount)}</p>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div>
            <dt className="text-zinc-500">Paid by</dt>
            <dd>{PAYMENT_MODE_LABEL[payment.mode] ?? payment.mode}</dd>
          </div>
          <div className="text-right">
            <dt className="text-zinc-500">{payment.mode === "cash" ? "Reference" : "UTR / transaction ID"}</dt>
            <dd className="break-all">{payment.reference ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Total fee for the month</dt>
            <dd className="tabular-nums">{fee ? formatMoney(fee.payable) : "—"}</dd>
          </div>
          <div className="text-right">
            <dt className="text-zinc-500">{payment.voided ? "Still due" : "Still due after this payment"}</dt>
            <dd className="font-semibold tabular-nums">{balanceAfter === null ? "—" : formatMoney(balanceAfter)}</dd>
          </div>
        </dl>

        {payment.notes ? <p className="mt-4 text-sm text-zinc-600">Note: {payment.notes}</p> : null}

        <footer className="mt-10 flex items-end justify-between gap-4 text-sm">
          <p className="text-xs text-zinc-500">Computer-generated receipt.</p>
          <div className="text-right">
            <div className="mb-1 h-8 w-40 border-b border-zinc-400" />
            <p className="text-zinc-500">Received by</p>
            <p className="font-medium">{payment.recorded_by_name ?? "—"}</p>
          </div>
        </footer>
      </article>
    </div>
  );
}
