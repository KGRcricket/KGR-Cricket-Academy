"use client";

import { ActionForm } from "@/components/form/action-form";
import { Field } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { PasswordInput } from "@/components/form/password-input";
import { changePassword } from "./actions";

export function PasswordForm() {
  return (
    <ActionForm action={changePassword} resetOnSuccess className="max-w-sm">
      <Field name="password" label="New password" hint="At least 8 characters. Generate fills both boxes — save it in your password manager." required>
        <PasswordInput id="password" generate confirmId="confirm" />
      </Field>
      <Field name="confirm" label="Confirm new password" required>
        <PasswordInput id="confirm" />
      </Field>
      <div>
        <SubmitButton pendingText="Saving…">Change password</SubmitButton>
      </div>
    </ActionForm>
  );
}
