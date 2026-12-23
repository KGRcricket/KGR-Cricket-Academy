"use client";

import { createContext, useActionState, useContext, useEffect, useRef } from "react";
import { toast } from "sonner";
import { initialActionState, type ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

const FieldErrorsContext = createContext<ActionState["fieldErrors"]>(undefined);
export const useFieldErrors = () => useContext(FieldErrorsContext);

function showResult(result: ActionState, toastOnSuccess: boolean) {
  if (!result.message) return;
  if (!result.ok) toast.error(result.message);
  else if (toastOnSuccess) toast.success(result.message);
}

/**
 * <form> bound to a server action via useActionState.
 * Shows a toast with the result, exposes field errors to <Field>, and calls
 * onSuccess (e.g. to close a dialog).
 *
 * With onSuccess, the result is reported as soon as the action returns, not in
 * an effect: the refreshed page may remove this form (a cancelled payment has no
 * Cancel button, a paid fee leaves the "Still due" list) and its effects with it.
 * Without onSuccess the action is passed as is, so the form works without JavaScript.
 */
export function ActionForm({
  action,
  children,
  className,
  onSuccess,
  resetOnSuccess = false,
  toastOnSuccess = true,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  onSuccess?: (state: ActionState) => void;
  resetOnSuccess?: boolean;
  toastOnSuccess?: boolean;
}) {
  const reportNow = onSuccess !== undefined;
  const [state, formAction] = useActionState<ActionState, FormData>(
    reportNow
      ? async (prev, formData) => {
          const result = await action(prev, formData);
          showResult(result, toastOnSuccess);
          if (result.ok) onSuccess(result);
          return result;
        }
      : action,
    initialActionState,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state.at) return;
    if (!reportNow) showResult(state, toastOnSuccess);
    if (state.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, reportNow, resetOnSuccess, toastOnSuccess]);

  return (
    <FieldErrorsContext.Provider value={state.ok ? undefined : state.fieldErrors}>
      <form ref={formRef} action={formAction} className={cn("grid gap-4", className)}>
        {!state.ok && state.message && state.fieldErrors?._form ? (
          <p className="text-sm text-destructive">{state.fieldErrors._form.join(" ")}</p>
        ) : null}
        {children}
      </form>
    </FieldErrorsContext.Provider>
  );
}
