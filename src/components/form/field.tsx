"use client";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useFieldErrors } from "./action-form";

/** Label + control + hint/error. `name` must match the input's name attribute. */
export function Field({
  name,
  label,
  hint,
  required,
  className,
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const errors = useFieldErrors()?.[name];
  return (
    <div className={cn("grid content-start gap-1.5", className)} data-invalid={errors ? true : undefined}>
      <Label htmlFor={name}>
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </Label>
      {children}
      {errors ? (
        <p className="text-xs text-destructive" id={`${name}-error`}>
          {errors.join(" ")}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
