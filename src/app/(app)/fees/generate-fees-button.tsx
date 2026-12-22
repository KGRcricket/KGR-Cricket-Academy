"use client";

import { WandSparklesIcon } from "lucide-react";
import { ActionForm } from "@/components/form/action-form";
import { SubmitButton } from "@/components/form/submit-button";
import { formatMonth } from "@/lib/format";
import { generateFees } from "./actions";

/** One-click "create this month's fee records for all active students" (safe to repeat). */
export function GenerateFeesButton({ month }: { month: string }) {
  return (
    <ActionForm action={generateFees} className="contents">
      <input type="hidden" name="month" value={month} />
      <SubmitButton pendingText="Generating…">
        <WandSparklesIcon /> Generate fees for {formatMonth(`${month}-01`)}
      </SubmitButton>
    </ActionForm>
  );
}
