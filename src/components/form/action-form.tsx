"use client";

import { createContext, useActionState, useContext, useEffect, useRef } from "react";
import { toast } from "sonner";
import { initialActionState, type ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

const FieldErrorsContext = createContext<ActionState["fieldErrors"]>(undefined);
export const useFieldErrors = () => useContext(FieldErrorsContext);

/**
 * <form> bound to a server action via useActionState.
 * Shows a toast with the result, exposes field errors to <Field>, and calls
 * onSuccess (e.g. to close a dialog). Works without JavaScript too.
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
  const [state, formAction] = useActionState(action, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });

  useEffect(() => {
    if (!state.at) return;
    if (state.ok) {
      if (toastOnSuccess && state.message) toast.success(state.message);
      if (resetOnSuccess) formRef.current?.reset();
      onSuccessRef.current?.(state);
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, resetOnSuccess, toastOnSuccess]);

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
