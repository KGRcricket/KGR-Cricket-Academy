"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { IndianRupeeIcon, PlusIcon } from "lucide-react";
import { ActionForm } from "@/components/form/action-form";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { SubmitButton } from "@/components/form/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/actions";
import { formatMoney, formatMonth, PAYMENT_MODE_LABEL } from "@/lib/format";
import { createFeeRecord, recordPayment } from "./actions";
import { PAYMENT_MODES, type PaymentActionState } from "./schema";

export type PayableFee = { id: string; outstanding: number; fee_month: string; student_name: string };

/** Record a full or partial payment against one fee record. */
export function RecordPaymentDialog({
  fee,
  today,
  trigger,
  onPaid,
}: {
  fee: PayableFee;
  today: string;
  trigger?: React.ReactElement;
  /** Called after a payment is saved, e.g. to reload a list. */
  onPaid?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const outstanding = Number(fee.outstanding);

  function onSuccess(state: ActionState) {
    setOpen(false);
    onPaid?.();
    const { paymentId, message } = state as PaymentActionState;
    toast.success(message ?? "Payment recorded.", {
      duration: 10000,
      action: paymentId
        ? { label: "View receipt", onClick: () => router.push(`/fees/receipt/${paymentId}`) }
        : undefined,
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          trigger ?? (
            <Button size="sm">
              <IndianRupeeIcon /> Take payment
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Take payment</DialogTitle>
          <DialogDescription>
            {fee.student_name} · {formatMonth(fee.fee_month)} · {formatMoney(outstanding)} due
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ActionForm action={recordPayment} onSuccess={onSuccess} toastOnSuccess={false}>
            <input type="hidden" name="fee_id" value={fee.id} />
            <Field name="amount" label="Amount (₹)" required hint={`Change this if they are paying only part of it. Most you can take: ${formatMoney(outstanding)}`}>
              <Input
                id="amount"
                name="amount"
                type="number"
                inputMode="decimal"
                min={0.01}
                max={outstanding}
                step="0.01"
                defaultValue={outstanding}
                required
                autoFocus
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="mode" label="Paid by" required>
                <NativeSelect id="mode" name="mode" className="w-full" defaultValue="cash" required>
                  {PAYMENT_MODES.map((m) => (
                    <NativeSelectOption key={m} value={m}>
                      {PAYMENT_MODE_LABEL[m]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field name="paid_on" label="Paid on" required>
                <Input id="paid_on" name="paid_on" type="date" max={today} defaultValue={today} required />
              </Field>
            </div>
            <Field name="reference" label="UPI or cheque number" hint="Optional">
              <Input id="reference" name="reference" maxLength={100} autoComplete="off" />
            </Field>
            <Field name="notes" label="Notes">
              <Textarea id="notes" name="notes" rows={2} maxLength={500} />
            </Field>
            <SubmitButton pendingText="Saving…">Save payment</SubmitButton>
          </ActionForm>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** Add one fee record by hand (mid-month joiner, or re-issue after a void). */
export function AddFeeRecordDialog({
  students,
  defaultStudentId,
  defaultMonth,
  trigger,
}: {
  students: { id: string; label: string }[];
  defaultStudentId?: string;
  defaultMonth: string;
  trigger?: React.ReactElement;
}) {
  return (
    <FormDialog
      title="Add one fee"
      description="For a student who joined mid-month, or to replace a cancelled fee."
      action={createFeeRecord}
      trigger={
        trigger ?? (
          <Button variant="outline">
            <PlusIcon /> Add one fee
          </Button>
        )
      }
    >
      {defaultStudentId ? (
        <input type="hidden" name="student_id" value={defaultStudentId} />
      ) : (
        <Field name="student_id" label="Student" required>
          <NativeSelect id="student_id" name="student_id" className="w-full" defaultValue="" required>
            <NativeSelectOption value="" disabled>
              Choose…
            </NativeSelectOption>
            {students.map((s) => (
              <NativeSelectOption key={s.id} value={s.id}>
                {s.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}
      <Field name="month" label="Month" required>
        <Input id="month" name="month" type="month" defaultValue={defaultMonth} required />
      </Field>
      <Field name="base_fee" label="Different fee (₹)" hint="Leave blank to use the student's normal monthly fee.">
        <Input id="base_fee" name="base_fee" type="number" inputMode="decimal" min={0} step="0.01" />
      </Field>
      <Field name="notes" label="Notes">
        <Textarea id="notes" name="notes" rows={2} maxLength={500} />
      </Field>
      <SubmitButton pendingText="Saving…">Add fee</SubmitButton>
    </FormDialog>
  );
}
