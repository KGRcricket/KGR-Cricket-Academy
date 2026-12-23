"use client";

import { CalendarPlusIcon } from "lucide-react";
import { ActionForm } from "@/components/form/action-form";
import { SubmitButton } from "@/components/form/submit-button";
import { formatMonth } from "@/lib/format";
import { generateFees } from "./actions";

/** One-click "create this month's fee records for all active students" (safe to repeat). */
export function GenerateFeesButton({ month, quiet }: { month: string; quiet?: boolean }) {
  return (
    <ActionForm action={generateFees} className="contents">
      <input type="hidden" name="month" value={month} />
      <SubmitButton variant={quiet ? "outline" : "default"} pendingText="Creating…">
        <CalendarPlusIcon /> <span>Create fees<span className="max-sm:sr-only"> for {formatMonth(`${month}-01`)}</span></span>
      </SubmitButton>
    </ActionForm>
  );
}
