"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/actions";
import { Field } from "./field";
import { FormDialog } from "./form-dialog";
import { SubmitButton } from "./submit-button";

/** Asks for a reason, then calls a void/cancel action with the record id. */
export function VoidDialog({
  id,
  action,
  title = "Void this entry?",
  description = "Voided entries stay in the history but no longer count. This cannot be undone.",
  label = "Void",
  confirmLabel = "Void entry",
  reasonPlaceholder = "Why is this being voided?",
}: {
  id: string;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  title?: string;
  description?: string;
  label?: string;
  confirmLabel?: string;
  reasonPlaceholder?: string;
}) {
  return (
    <FormDialog
      title={title}
      description={description}
      action={action}
      trigger={
        <Button variant="ghost" size="sm" className="text-destructive">
          {label}
        </Button>
      }
    >
      <input type="hidden" name="id" value={id} />
      <Field name="reason" label="Reason" required>
        <Textarea id="reason" name="reason" required minLength={3} placeholder={reasonPlaceholder} />
      </Field>
      <SubmitButton variant="destructive" pendingText="Saving…">
        {confirmLabel}
      </SubmitButton>
    </FormDialog>
  );
}
