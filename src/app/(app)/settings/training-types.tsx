"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { SubmitButton } from "@/components/form/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { TrainingTypeRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { saveTrainingType } from "./actions";

const FEE_NOTE = "A new fee applies only to months you create after the change. Older months keep their old fee.";

function TrainingTypeFields({ type }: { type?: TrainingTypeRow }) {
  return (
    <>
      {type ? <input type="hidden" name="id" value={type.id} /> : null}
      <Field name="name" label="Name" required>
        <Input id="name" name="name" defaultValue={type?.name ?? ""} required maxLength={40} placeholder="e.g. Regular" />
      </Field>
      <Field name="monthly_fee" label="Monthly fee (₹)" required hint={type ? FEE_NOTE : undefined}>
        <Input
          id="monthly_fee"
          name="monthly_fee"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          defaultValue={type?.monthly_fee ?? ""}
          required
        />
      </Field>
      <Field name="description" label="Description">
        <Textarea id="description" name="description" rows={2} maxLength={200} defaultValue={type?.description ?? ""} />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={type ? type.active : true} className="mt-0.5 size-5 accent-primary" />
        <span>
          Active
          <span className="block text-xs text-muted-foreground">Inactive types can&apos;t be chosen for new students.</span>
        </span>
      </label>
      <SubmitButton pendingText="Saving…">{type ? "Save changes" : "Add training type"}</SubmitButton>
    </>
  );
}

export function TrainingTypes({ types }: { types: TrainingTypeRow[] }) {
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{FEE_NOTE} If a student has their own special fee, that is used instead.</p>
      <ul className="divide-y rounded-xl border">
        {types.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="font-medium">
                {t.name}
                {!t.active ? <span className="ml-2 text-xs font-normal text-muted-foreground">(inactive)</span> : null}
              </p>
              {t.description ? <p className="text-sm text-muted-foreground">{t.description}</p> : null}
            </div>
            <div className="flex items-center gap-3">
              <span className="font-semibold tabular-nums">{formatMoney(t.monthly_fee)}<span className="text-xs font-normal text-muted-foreground">/month</span></span>
              <FormDialog
                title={`Edit ${t.name}`}
                action={saveTrainingType}
                trigger={
                  <Button variant="outline" size="sm">
                    <PencilIcon /> Edit
                  </Button>
                }
              >
                <TrainingTypeFields type={t} />
              </FormDialog>
            </div>
          </li>
        ))}
        {!types.length ? <li className="p-3 text-sm text-muted-foreground">No training types yet.</li> : null}
      </ul>
      <div>
        <FormDialog
          title="Add training type"
          description="For example a new batch or coaching level."
          action={saveTrainingType}
          trigger={
            <Button variant="outline" size="sm">
              <PlusIcon /> Add training type
            </Button>
          }
        >
          <TrainingTypeFields />
        </FormDialog>
      </div>
    </div>
  );
}
