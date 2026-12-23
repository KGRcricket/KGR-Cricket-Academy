import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheckIcon } from "lucide-react";
import { ActionFormButton } from "@/components/form/action-form-button";
import { BackLink } from "@/components/back-link";
import { formatDate, formatMoney, formatMonth, PAYMENT_MODE_LABEL, todayISO } from "@/lib/format";
import { getPortalData } from "../../data";
import { EmptyState, Panel, PortalTitle } from "../../ui";
import { withdrawPaymentProof } from "../actions";
import { ProofForm } from "./proof-form";

export const metadata: Metadata = { title: "Send payment screenshot" };

export default async function PortalSendProof({ params }: PageProps<"/portal/fees/[id]">) {
  const { id } = await params;
  const { fees, proofs } = await getPortalData();
  const fee = fees.find((f) => f.id === id); // only the student's own fees are loaded
  if (!fee) notFound();

  const month = formatMonth(fee.fee_month);
  const due = Number(fee.outstanding);
  const latest = proofs.find((p) => p.fee_record_id === fee.id);

  return (
    <>
      <BackLink href="/portal/fees">My fees</BackLink>
      <PortalTitle title={latest?.status === "waiting" ? "Payment screenshot" : "Send payment screenshot"} subtitle={due > 0 ? `${month} fee · ${formatMoney(due)} due` : `${month} fee`} />

      {latest?.status === "waiting" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,34rem)]">
          <Panel>
            {/* eslint-disable-next-line @next/next/no-img-element -- private picture, served per user */}
            <img src={`/payment-screenshot/${latest.id}`} alt="The payment screenshot you sent" className="mx-auto max-h-[32rem] rounded-lg border" />
          </Panel>
          <Panel title="The academy is checking this" className="self-start">
            <p className="mb-4 text-base text-muted-foreground">Your receipt appears under Receipts as soon as it is accepted.</p>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-base">
              <dt className="text-muted-foreground">Amount</dt>
              <dd className="text-right font-semibold tabular-nums">{formatMoney(latest.amount)}</dd>
              <dt className="text-muted-foreground">UTR / transaction ID</dt>
              <dd className="text-right font-semibold break-all">{latest.reference}</dd>
              <dt className="text-muted-foreground">Paid on</dt>
              <dd className="text-right">{formatDate(latest.paid_on)}</dd>
              <dt className="text-muted-foreground">Paid by</dt>
              <dd className="text-right">{PAYMENT_MODE_LABEL[latest.mode]}</dd>
            </dl>
            <div className="mt-5">
              <ActionFormButton action={withdrawPaymentProof} fields={{ id: latest.id }} variant="outline" confirm="Take this screenshot back? You can then send the right one.">
                Sent by mistake? Take it back
              </ActionFormButton>
            </div>
          </Panel>
        </div>
      ) : due <= 0 ? (
        <Panel>
          <EmptyState icon={<CircleCheckIcon />} title={`${month} is paid`} text="Nothing is due for this month, so there is nothing to send." />
        </Panel>
      ) : (
        <>
          {latest?.status === "rejected" ? (
            <p className="mb-5 rounded-xl border border-red-300 bg-red-50 p-4 text-base text-red-800">
              <strong>Your last screenshot was not accepted.</strong> {latest.reject_reason}
            </p>
          ) : null}
          <ProofForm feeId={fee.id} due={due} today={todayISO()} />
        </>
      )}
    </>
  );
}
