"use client";

import { ActionForm } from "@/components/form/action-form";
import { Field } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { AcademySettingsRow } from "@/lib/database.types";
import { updateAcademySettings } from "./actions";
import { TIMEZONES } from "./schema";

export function AcademyForm({ settings }: { settings: AcademySettingsRow | null }) {
  const tz = settings?.timezone ?? "Asia/Kolkata";
  const known = TIMEZONES.some((t) => t.value === tz);
  return (
    <ActionForm action={updateAcademySettings} className="max-w-2xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="academy_name" label="Academy name" required className="sm:col-span-2">
          <Input id="academy_name" name="academy_name" defaultValue={settings?.academy_name ?? ""} required maxLength={80} />
        </Field>
        <Field name="fee_due_day" label="Fee due day" hint="Day of the month fees are due (1–28)." required>
          <Input
            id="fee_due_day"
            name="fee_due_day"
            type="number"
            inputMode="numeric"
            min={1}
            max={28}
            step={1}
            defaultValue={settings?.fee_due_day ?? 10}
            required
          />
        </Field>
        <Field name="receipt_prefix" label="Receipt prefix" hint="Shown before receipt numbers, e.g. RCPT. Letters and digits only." required>
          <Input
            id="receipt_prefix"
            name="receipt_prefix"
            defaultValue={settings?.receipt_prefix ?? "RCPT"}
            required
            maxLength={8}
            pattern="[A-Za-z0-9]{1,8}"
            className="uppercase"
            autoCapitalize="characters"
          />
        </Field>
        <Field name="timezone" label="Timezone" hint="Used to work out today's date for fees.">
          <NativeSelect id="timezone" name="timezone" className="w-full" defaultValue={tz}>
            {TIMEZONES.map((t) => (
              <NativeSelectOption key={t.value} value={t.value}>
                {t.label}
              </NativeSelectOption>
            ))}
            {!known ? <NativeSelectOption value={tz}>{tz}</NativeSelectOption> : null}
          </NativeSelect>
        </Field>
      </div>
      <div>
        <SubmitButton pendingText="Saving…">Save academy settings</SubmitButton>
      </div>
    </ActionForm>
  );
}
