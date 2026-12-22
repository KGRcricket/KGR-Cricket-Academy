"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { initialActionState, type ActionState } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "./submit-button";

/**
 * A single button that submits hidden fields to a server action
 * (e.g. "Mark inactive"). Optional browser confirm() before submitting.
 */
export function ActionFormButton({
  action,
  fields,
  confirm,
  children,
  ...buttonProps
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  fields: Record<string, string>;
  confirm?: string;
  children: React.ReactNode;
} & Omit<React.ComponentProps<typeof Button>, "type" | "children" | "formAction">) {
  const [state, formAction] = useActionState(action, initialActionState);

  useEffect(() => {
    if (!state.at || !state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <SubmitButton {...buttonProps}>{children}</SubmitButton>
    </form>
  );
}
