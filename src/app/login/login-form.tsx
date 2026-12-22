"use client";

import { ActionForm } from "@/components/form/action-form";
import { Field } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/form/password-input";
import { signIn } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  return (
    <ActionForm action={signIn} toastOnSuccess={false}>
      <input type="hidden" name="next" value={next ?? ""} />
      <Field name="email" label="Email or Login ID" hint="Students: use the Login ID the academy gave you (e.g. STU-0002).">
        <Input id="email" name="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
      </Field>
      <Field name="password" label="Password">
        <PasswordInput id="password" autoComplete="current-password" minLength={1} />
      </Field>
      <SubmitButton className="w-full" pendingText="Signing in…">
        Sign in
      </SubmitButton>
    </ActionForm>
  );
}
