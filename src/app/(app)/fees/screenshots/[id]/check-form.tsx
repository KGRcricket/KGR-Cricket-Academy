"use client";

import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/form/action-form";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { SubmitButton } from "@/components/form/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { PaymentMode } from "@/lib/database.types";
import { formatMoney, PAYMENT_MODE_LABEL } from "@/lib/format";
import { PROOF_MODES } from "@/lib/payment-proof";
import { acceptProof, rejectProof } from "../../actions";
import type { PaymentActionState } from "../../schema";

/** Staff compare the details with the bank, correct them if needed, and accept or turn down. */
export function CheckForm({
  proof,
  due,
  today,
}: {
  proof: { id: string; amount: number; reference: string; paid_on: string; mode: PaymentMode };
  due: number;
  today: string;
}) {
  const router = useRouter();
  return (
    <div className="grid gap-4">
      {due > 0 ? (
        <ActionForm
          action={acceptProof}
          onSuccess={(state) => {
            const { paymentId } = state as PaymentActionState;
            router.push(paymentId ? `/fees/receipt/${paymentId}` : "/fees/screenshots");
          }}
        >
          <input type="hidden" name="id" value={proof.id} />
          <Field name="reference" label="UTR / transaction ID" required hint="This number is printed on the receipt.">
            <Input id="reference" name="reference" defaultValue={proof.reference} maxLength={60} autoComplete="off" spellCheck={false} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="amount" label="Amount (₹)" required hint={`Most: ${formatMoney(due)}`}>
              <Input id="amount" name="amount" type="number" inputMode="decimal" min={0.01} max={due} step="0.01" defaultValue={Math.min(proof.amount, due)} required />
            </Field>
            <Field name="paid_on" label="Paid on" required>
              <Input id="paid_on" name="paid_on" type="date" max={today} defaultValue={proof.paid_on} required />
            </Field>
            <Field name="mode" label="Paid by" required>
              <NativeSelect id="mode" name="mode" className="w-full" defaultValue={proof.mode} required>
                {PROOF_MODES.map((m) => (
                  <NativeSelectOption key={m} value={m}>
                    {PAYMENT_MODE_LABEL[m]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <SubmitButton pendingText="Making receipt…">Yes, accept and make receipt</SubmitButton>
        </ActionForm>
      ) : null}
      <FormDialog
        title="Not accept this screenshot?"
        description="The fee stays due. The student sees your reason and can send another screenshot."
        action={rejectProof}
        trigger={
          <Button variant="outline" className="text-destructive">
            No, do not accept
          </Button>
        }
      >
        <input type="hidden" name="id" value={proof.id} />
        <Field name="reason" label="Reason for the student" required>
          <Textarea id="reason" name="reason" required minLength={3} maxLength={300} placeholder="For example: this payment is not in our account" />
        </Field>
        <SubmitButton variant="destructive" pendingText="Saving…">
          Do not accept
        </SubmitButton>
      </FormDialog>
    </div>
  );
}
