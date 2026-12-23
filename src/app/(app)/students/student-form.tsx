"use client";

import { ActionForm } from "@/components/form/action-form";
import { PasswordInput } from "@/components/form/password-input";
import { Field } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/actions";
import type { StudentRow, TrainingTypeRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";

export function StudentForm({
  action,
  trainingTypes,
  student,
  today,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  trainingTypes: TrainingTypeRow[];
  student?: StudentRow;
  today: string;
}) {
  return (
    <ActionForm action={action} className="max-w-3xl">
      {student ? <input type="hidden" name="id" value={student.id} /> : null}

      <fieldset className="grid gap-5 rounded-xl border bg-card p-5 sm:grid-cols-2">
        <legend className="rounded-md bg-card px-2 text-lg font-semibold">Student</legend>
        <Field name="full_name" label="Full name" required>
          <Input id="full_name" name="full_name" defaultValue={student?.full_name} required />
        </Field>
        <Field name="date_of_birth" label="Date of birth">
          <Input id="date_of_birth" name="date_of_birth" type="date" max={today} defaultValue={student?.date_of_birth ?? ""} />
        </Field>
        <Field name="training_type_id" label="Training type" required>
          <NativeSelect id="training_type_id" name="training_type_id" className="w-full" defaultValue={student?.training_type_id ?? ""} required>
            <NativeSelectOption value="" disabled>
              Choose…
            </NativeSelectOption>
            {trainingTypes.map((t) => (
              <NativeSelectOption key={t.id} value={t.id} disabled={!t.active && t.id !== student?.training_type_id}>
                {t.name} — {formatMoney(t.monthly_fee)}/month
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field name="session" label="Session" required>
          <NativeSelect id="session" name="session" className="w-full" defaultValue={student?.session ?? ""} required>
            <NativeSelectOption value="" disabled>
              Choose…
            </NativeSelectOption>
            <NativeSelectOption value="morning">Morning</NativeSelectOption>
            <NativeSelectOption value="evening">Evening</NativeSelectOption>
            <NativeSelectOption value="both">Both (morning and evening)</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field name="fee_override" label="Different monthly fee (₹)" hint="Leave blank for the normal fee.">
          <Input id="fee_override" name="fee_override" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={student?.fee_override ?? ""} />
        </Field>
        <Field name="join_date" label="Joining date" required>
          <Input id="join_date" name="join_date" type="date" defaultValue={student?.join_date ?? today} required />
        </Field>
        <Field name="status" label="Status">
          <NativeSelect id="status" name="status" className="w-full" defaultValue={student?.status ?? "active"}>
            <NativeSelectOption value="active">Active</NativeSelectOption>
            <NativeSelectOption value="inactive">Inactive</NativeSelectOption>
          </NativeSelect>
        </Field>
      </fieldset>

      <fieldset className="grid gap-5 rounded-xl border bg-card p-5 sm:grid-cols-2">
        <legend className="rounded-md bg-card px-2 text-lg font-semibold">Parent / guardian</legend>
        <Field name="guardian_name" label="Parent / guardian name" required>
          <Input id="guardian_name" name="guardian_name" defaultValue={student?.guardian_name} required />
        </Field>
        <Field name="guardian_phone" label="Phone" required>
          <Input id="guardian_phone" name="guardian_phone" type="tel" inputMode="tel" defaultValue={student?.guardian_phone} required />
        </Field>
        <Field name="alt_phone" label="Other phone">
          <Input id="alt_phone" name="alt_phone" type="tel" inputMode="tel" defaultValue={student?.alt_phone ?? ""} />
        </Field>
        <Field name="email" label="Email">
          <Input id="email" name="email" type="email" defaultValue={student?.email ?? ""} />
        </Field>
        <Field name="address" label="Address" className="sm:col-span-2">
          <Textarea id="address" name="address" rows={2} defaultValue={student?.address ?? ""} />
        </Field>
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="guardian_consent" defaultChecked={student?.guardian_consent} className="mt-0.5 size-5 accent-primary" />
          <span>
            Guardian has agreed to the academy storing these details for training and fees.
            <span className="block text-xs text-muted-foreground">Recommended for minors under India&apos;s DPDP Act 2023.</span>
          </span>
        </label>
      </fieldset>

      {!student ? (
        <fieldset className="grid gap-5 rounded-xl border bg-card p-5 sm:grid-cols-2">
          <legend className="rounded-md bg-card px-2 text-lg font-semibold">Student login (optional)</legend>
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Give the student (or parent) a Login ID and password so they can check their own fees, payments and receipts. They
            can&apos;t see other students. Leave the password empty to skip — you can create the login later from the student&apos;s page.
          </p>
          <Field name="login_id" label="Login ID" hint="Leave blank to use the Student ID (e.g. STU-0004), shown after saving.">
            <Input
              id="login_id"
              name="login_id"
              placeholder="Same as Student ID"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={30}
            />
          </Field>
          <Field name="login_password" label="Password" hint="At least 8 characters. Use Generate, then Copy and give it privately.">
            <PasswordInput id="login_password" generate required={false} />
          </Field>
        </fieldset>
      ) : null}

      <Field name="notes" label="Notes">
        <Textarea id="notes" name="notes" rows={2} defaultValue={student?.notes ?? ""} />
      </Field>

      <div>
        <SubmitButton pendingText="Saving…">{student ? "Save changes" : "Add student"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
