import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircleIcon } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { FeeStatusBadge, VoidedBadge } from "@/components/status-badge";
import { VoidDialog } from "@/components/form/void-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hasRole, requireRole } from "@/lib/auth";
import { BRAND_NAME } from "@/lib/brand";
import { formatDate, formatMoney, formatMonth, PAYMENT_MODE_LABEL, todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { voidFeeRecord, voidPayment } from "../actions";
import { AddFeeRecordDialog, RecordPaymentDialog } from "../fee-dialogs";
import { feeReminderLink } from "../reminder";
import { ScreenshotsWaiting } from "../screenshots/waiting-link";

export const metadata: Metadata = { title: "Fee" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function FeeRecordPage({ params }: PageProps<"/fees/[id]">) {
  const session = await requireRole("viewer");
  const canStaff = hasRole(session, "staff");
  const isAdmin = hasRole(session, "admin");
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: fee, error } = await supabase.from("v_fee_records").select("*").eq("id", id).maybeSingle();
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Could not load this fee: {error.message}</AlertDescription>
      </Alert>
    );
  }
  if (!fee) notFound();

  const [{ data: payments }, { data: discounts }, { data: voidedBy }, { data: waiting }, { data: settings }] = await Promise.all([
    supabase.from("v_payments").select("*").eq("fee_record_id", fee.id).order("created_at"),
    supabase
      .from("v_discounts")
      .select("*")
      .eq("student_id", fee.student_id)
      .eq("status", "approved")
      .lte("from_month", fee.fee_month)
      .gte("to_month", fee.fee_month)
      .order("from_month"),
    fee.voided_by
      ? supabase.from("profiles").select("full_name").eq("id", fee.voided_by).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("v_payment_proofs").select("id").eq("fee_record_id", fee.id).eq("status", "waiting").maybeSingle(),
    supabase.from("academy_settings").select("academy_name").maybeSingle(),
  ]);

  const reminder = feeReminderLink(fee, settings?.academy_name ?? BRAND_NAME);
  const isVoid = fee.status === "void";
  const outstanding = Number(fee.outstanding);
  const livePayments = (payments ?? []).filter((p) => !p.voided);
  const today = todayISO();
  const monthKey = fee.fee_month.slice(0, 7);

  return (
    <>
      <BackLink href={`/fees?month=${monthKey}`}>Fees for {formatMonth(fee.fee_month)}</BackLink>
      <PageHeader
        title={`${fee.student_name} · ${formatMonth(fee.fee_month)}`}
        description={
          <>
            <Link href={`/students/${fee.student_id}`} className="hover:underline">
              {fee.student_code}
            </Link>{" "}
            · {fee.training_type}
          </>
        }
        actions={
          <>
            {canStaff && !isVoid && outstanding > 0 ? (
              <RecordPaymentDialog
                fee={{ id: fee.id, outstanding, fee_month: fee.fee_month, student_name: fee.student_name }}
                today={today}
                trigger={<Button>Take payment</Button>}
              />
            ) : null}
            {reminder ? (
              <a href={reminder} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                <MessageCircleIcon /> WhatsApp reminder
              </a>
            ) : null}
            {canStaff && isVoid ? (
              <AddFeeRecordDialog
                students={[{ id: fee.student_id, label: fee.student_name }]}
                defaultStudentId={fee.student_id}
                defaultMonth={monthKey}
                trigger={<Button variant="outline">Create a new fee</Button>}
              />
            ) : null}
          </>
        }
      />

      {waiting ? <ScreenshotsWaiting count={1} href={`/fees/screenshots/${waiting.id}`} /> : null}

      {isVoid ? (
        <Alert className="mb-4">
          <AlertTitle>This fee was cancelled</AlertTitle>
          <AlertDescription>
            Reason: {fee.void_reason ?? "—"}
            <br />
            Cancelled {formatDate(fee.voided_at)}
            {voidedBy?.full_name ? ` by ${voidedBy.full_name}` : ""}.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-2">
              Fee <FeeStatusBadge status={fee.status} />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Month</dt>
              <dd className="text-right">{formatMonth(fee.fee_month)}</dd>
              <dt className="text-muted-foreground">Fee</dt>
              <dd className="text-right tabular-nums">{formatMoney(fee.base_fee)}</dd>
              <dt className="text-muted-foreground">Discount</dt>
              <dd className="text-right tabular-nums">− {formatMoney(fee.discount_amount)}</dd>
              <dt className="font-medium">To pay</dt>
              <dd className="text-right font-medium tabular-nums">{formatMoney(fee.payable)}</dd>
              <dt className="text-muted-foreground">Paid</dt>
              <dd className="text-right tabular-nums text-emerald-700">{formatMoney(fee.amount_paid)}</dd>
              <dt className="font-medium">Still due</dt>
              <dd
                className={cn(
                  "text-right font-semibold tabular-nums",
                  !isVoid && outstanding > 0 && "text-red-700",
                )}
              >
                {formatMoney(isVoid ? 0 : outstanding)}
              </dd>
              <dt className="text-muted-foreground">Due date</dt>
              <dd className="text-right">{formatDate(fee.due_date)}</dd>
              <dt className="text-muted-foreground">Parent / guardian</dt>
              <dd className="text-right">
                {fee.guardian_name}
                <span className="block text-xs text-muted-foreground">{fee.guardian_phone}</span>
              </dd>
            </dl>
            {fee.notes ? <p className="mt-4 rounded-md bg-muted p-2 text-sm whitespace-pre-wrap">{fee.notes}</p> : null}
          </CardContent>
        </Card>

        <div className="grid content-start gap-4 xl:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Payments</CardTitle>
            </CardHeader>
            <CardContent>
              {payments && payments.length ? (
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Receipt</TableHead>
                        <TableHead className="@max-lg/table:hidden">Date</TableHead>
                        <TableHead className="@max-lg/table:hidden">Paid by</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="@max-lg/table:hidden">Taken by</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map((p) => (
                        <TableRow key={p.id} className={p.voided ? "text-muted-foreground" : undefined}>
                          <TableCell className="whitespace-nowrap">
                            <Link href={`/fees/receipt/${p.id}`} className="font-medium hover:underline">
                              {p.receipt_no}
                            </Link>
                            <span className="block text-sm text-muted-foreground @lg/table:hidden">{formatDate(p.paid_on)}</span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap @max-lg/table:hidden">{formatDate(p.paid_on)}</TableCell>
                          <TableCell className="@max-lg/table:hidden">
                            {PAYMENT_MODE_LABEL[p.mode] ?? p.mode}
                            {p.reference ? (
                              <span className="block max-w-40 truncate text-sm text-muted-foreground" title={p.reference}>
                                {p.reference}
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className={cn("text-right tabular-nums", p.voided && "line-through")}>
                            {formatMoney(p.amount)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap @max-lg/table:hidden">{p.recorded_by_name ?? "—"}</TableCell>
                          <TableCell className="whitespace-nowrap text-right">
                            {p.voided ? (
                              <span className="inline-flex flex-col items-end gap-0.5">
                                <VoidedBadge />
                                {p.void_reason ? <span className="text-xs">{p.void_reason}</span> : null}
                              </span>
                            ) : isAdmin ? (
                              <VoidDialog
                                id={p.id}
                                action={voidPayment}
                                title="Cancel this payment?"
                                description={`Receipt ${p.receipt_no} for ${formatMoney(p.amount)} will no longer count, and the amount due goes back up. You cannot undo this.`}
                                confirmLabel="Yes, cancel payment"
                              />
                            ) : null}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No payments yet.</p>
              )}
            </CardContent>
          </Card>

          {discounts && discounts.length ? (
            <Card>
              <CardHeader>
                <CardTitle>Approved discounts for this month</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-2 text-sm">
                  {discounts.map((d) => (
                    <li key={d.id} className="flex flex-wrap justify-between gap-2">
                      <span>
                        {d.discount_type === "percent" ? `${Number(d.value)}%` : formatMoney(d.value)} — {d.reason}
                      </span>
                      <span className="text-muted-foreground">
                        {formatMonth(d.from_month)} – {formatMonth(d.to_month)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">A discount can never be more than the monthly fee.</p>
              </CardContent>
            </Card>
          ) : null}

          {isAdmin && !isVoid ? (
            <Card>
              <CardHeader>
                <CardTitle>Created by mistake?</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm text-muted-foreground">
                <p>
                  Cancel this fee if it should not be there. It stays in the history but no longer counts.
                  {livePayments.length
                    ? ` First cancel the ${livePayments.length} payment${livePayments.length === 1 ? "" : "s"} above.`
                    : ""}
                </p>
                <div>
                  <VoidDialog
                    id={fee.id}
                    action={voidFeeRecord}
                    title="Cancel this fee?"
                    description="Cancel any payments on it first. You can create a new fee for the same month afterwards."
                    label="Cancel this fee"
                    confirmLabel="Yes, cancel fee"
                  />
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
