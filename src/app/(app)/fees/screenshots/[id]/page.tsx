import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangleIcon, ReceiptTextIcon } from "lucide-react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { formatDate, formatMoney, formatMonth, todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { CheckForm } from "./check-form";

export const metadata: Metadata = { title: "Check payment screenshot" };

export default async function CheckScreenshotPage({ params }: PageProps<"/fees/screenshots/[id]">) {
  await requireRole("staff");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: proof, error } = await supabase.from("v_payment_proofs").select("*").eq("id", id).maybeSingle();
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Could not load this screenshot: {error.message}</AlertDescription>
      </Alert>
    );
  }
  if (!proof) notFound();
  const due = Number(proof.outstanding);

  return (
    <>
      <BackLink href="/fees/screenshots">Payment screenshots</BackLink>
      <PageHeader
        title={`${proof.student_name} · ${formatMonth(proof.fee_month)}`}
        description={
          <>
            <Link href={`/students/${proof.student_id}`} className="text-primary underline underline-offset-4">
              {proof.student_code}
            </Link>{" "}
            · sent {formatDate(proof.created_at)}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,36rem)]">
        <Card>
          <CardContent>
            <a href={`/payment-screenshot/${proof.id}`} target="_blank" rel="noopener noreferrer" className="block text-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- private picture, served per user */}
              <img src={`/payment-screenshot/${proof.id}`} alt="Payment screenshot sent by the student" className="mx-auto max-h-96 rounded-lg border lg:max-h-[36rem]" />
              <span className="mt-2 inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4">Open full size</span>
            </a>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          {proof.also_used_on ? (
            <Alert variant="destructive">
              <AlertTriangleIcon />
              <AlertTitle>This payment number is already on receipt {proof.also_used_on}</AlertTitle>
              <AlertDescription>Accept it only if one transfer covered both fees.</AlertDescription>
            </Alert>
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle>{proof.status === "waiting" ? "Is the money in the academy's account?" : proof.status === "accepted" ? "Accepted" : "Not accepted"}</CardTitle>
            </CardHeader>
            <CardContent>
              {proof.status === "waiting" ? (
                due <= 0 ? (
                  <p className="mb-4 text-base">Nothing is due for this month any more, so this can only be turned down.</p>
                ) : (
                  <p className="mb-4 text-base text-muted-foreground">
                    Find this number in your UPI or bank app first. {formatMoney(due)} is due for {formatMonth(proof.fee_month)}.
                  </p>
                )
              ) : (
                <p className="mb-4 text-base">
                  {formatMoney(proof.amount)} · {proof.reference} · {formatDate(proof.decided_at)}
                  {proof.reject_reason ? <span className="block text-muted-foreground">Reason: {proof.reject_reason}</span> : null}
                </p>
              )}
              {proof.status === "waiting" ? (
                <CheckForm proof={{ id: proof.id, amount: Number(proof.amount), reference: proof.reference, paid_on: proof.paid_on, mode: proof.mode }} due={due} today={todayISO()} />
              ) : proof.payment_id ? (
                <Link href={`/fees/receipt/${proof.payment_id}`} className={buttonVariants()}>
                  <ReceiptTextIcon /> Open receipt
                </Link>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
