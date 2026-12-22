"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ActionForm } from "./action-form";
import type { ActionState } from "@/lib/actions";

/**
 * A button that opens a dialog containing a server-action form.
 * The dialog closes automatically when the action succeeds.
 */
export function FormDialog({
  trigger,
  title,
  description,
  action,
  children,
  wide,
}: {
  trigger: React.ReactElement;
  title: string;
  description?: string;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className={`max-h-[calc(100dvh-2rem)] overflow-y-auto ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {open ? (
          <ActionForm action={action} onSuccess={() => setOpen(false)}>
            {children}
          </ActionForm>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
