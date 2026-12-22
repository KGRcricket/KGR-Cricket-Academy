"use client";

import { useState } from "react";
import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { SubmitButton } from "@/components/form/submit-button";
import { VoidDialog } from "@/components/form/void-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { DiscountType } from "@/lib/database.types";
import { cancelDiscount, decideDiscount, requestDiscount } from "./actions";

export type StudentOption = { id: string; label: string };

/** Staff: request a discount (needs admin approval). Admin: add a discount (applied immediately). */
export function RequestDiscountDialog({
  students,
  defaultStudentId,
  defaultMonth,
  isAdmin,
  trigger,
}: {
  students: StudentOption[];
  defaultStudentId?: string;
  defaultMonth: string;
  isAdmin: boolean;
  trigger?: React.ReactElement;
}) {
  return (
    <FormDialog
      title={isAdmin ? "Add discount" : "Request discount"}
      description={
        isAdmin
          ? "As an admin, this discount will be applied immediately to the student's fees for these months."
          : "Your request will be sent to admin for approval. Fees change only after it is approved."
      }
      action={requestDiscount}
      trigger={
        trigger ?? (
          <Button>
            <PlusIcon /> {isAdmin ? "Add discount" : "Request discount"}
          </Button>
        )
      }
    >
      <RequestDiscountFields
        students={students}
        defaultStudentId={defaultStudentId}
        defaultMonth={defaultMonth}
        isAdmin={isAdmin}
      />
    </FormDialog>
  );
}

/** Rendered only while the dialog is open, so its state resets on every open. */
function RequestDiscountFields({
  students,
  defaultStudentId,
  defaultMonth,
  isAdmin,
}: {
  students: StudentOption[];
  defaultStudentId?: string;
  defaultMonth: string;
  isAdmin: boolean;
}) {
  const [type, setType] = useState<DiscountType>("fixed");
  const [from, setFrom] = useState(defaultMonth);

  return (
    <>
      {defaultStudentId ? (
        <input type="hidden" name="student_id" value={defaultStudentId} />
      ) : (
        <Field name="student_id" label="Student" required>
          <NativeSelect id="student_id" name="student_id" className="w-full" defaultValue="" required>
            <NativeSelectOption value="" disabled>
              Choose a student…
            </NativeSelectOption>
            {students.map((s) => (
              <NativeSelectOption key={s.id} value={s.id}>
                {s.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field name="discount_type" label="Type" required>
          <NativeSelect
            id="discount_type"
            name="discount_type"
            className="w-full"
            value={type}
            onChange={(e) => setType(e.target.value as DiscountType)}
          >
            <NativeSelectOption value="fixed">Fixed amount (₹)</NativeSelectOption>
            <NativeSelectOption value="percent">Percent (%)</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field
          name="value"
          label={type === "percent" ? "Percent off" : "Amount off (₹)"}
          hint={type === "percent" ? "1 to 100" : "Per month"}
          required
        >
          <Input
            id="value"
            name="value"
            type="number"
            inputMode="decimal"
            min={0.01}
            max={type === "percent" ? 100 : undefined}
            step="0.01"
            placeholder={type === "percent" ? "e.g. 20" : "e.g. 500"}
            required
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field name="from_month" label="From month" required>
          <Input
            id="from_month"
            name="from_month"
            type="month"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            required
          />
        </Field>
        <Field name="to_month" label="To month" hint="Blank = same month">
          <Input id="to_month" name="to_month" type="month" min={from || undefined} />
        </Field>
      </div>

      <Field name="reason" label="Reason" required>
        <Textarea
          id="reason"
          name="reason"
          rows={2}
          required
          minLength={3}
          maxLength={500}
          placeholder="e.g. Sibling discount, financial hardship"
        />
      </Field>

      <p className="text-xs text-muted-foreground">
        The amount payable for a month never goes below ₹0.
      </p>

      <SubmitButton pendingText="Saving…">{isAdmin ? "Apply discount" : "Send request"}</SubmitButton>
    </>
  );
}

/** Admin: approve or reject a pending discount, with an optional note. */
export function DecideDiscountDialog({
  id,
  approve,
  summary,
}: {
  id: string;
  approve: boolean;
  /** e.g. "20% for Ravi Kumar, Mar 2026" */
  summary: string;
}) {
  return (
    <FormDialog
      title={approve ? "Approve discount?" : "Reject discount?"}
      description={
        approve
          ? `${summary}. The student's fee records for these months will be updated.`
          : `${summary}. The student's fees will not change.`
      }
      action={decideDiscount}
      trigger={
        approve ? (
          <Button variant="outline" size="sm">
            <CheckIcon /> Approve
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="text-destructive">
            <XIcon /> Reject
          </Button>
        )
      }
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={approve ? "approve" : "reject"} />
      <Field name="note" label="Note" hint="Optional">
        <Textarea id="note" name="note" rows={2} maxLength={500} />
      </Field>
      <SubmitButton variant={approve ? "default" : "destructive"} pendingText="Saving…">
        {approve ? "Approve" : "Reject"}
      </SubmitButton>
    </FormDialog>
  );
}

/** Admin: cancel a pending or approved discount (reason required). */
export function CancelDiscountDialog({ id }: { id: string }) {
  return (
    <VoidDialog
      id={id}
      action={cancelDiscount}
      title="Cancel this discount?"
      description="It stays in the history but stops applying. Fee records for those months are recalculated."
      label="Cancel"
      confirmLabel="Cancel discount"
      reasonPlaceholder="Why is this discount being cancelled?"
    />
  );
}
