import { z } from "zod";
import type { ActionState } from "@/lib/actions";

/** recordPayment returns the new payment so the dialog can link to its receipt. */
export type PaymentActionState = ActionState & { paymentId?: string; receiptNo?: string };

export const PAYMENT_MODES = ["cash", "upi", "bank_transfer", "card", "other"] as const;

/** "YYYY-MM" (from <input type="month">) → "YYYY-MM-01". */
export const monthField = z
  .string({ error: "Choose a month" })
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a valid month")
  .transform((v) => `${v}-01`);

/** Money typed by staff: positive, at most 2 decimals. */
const money = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .regex(/^\d+(\.\d{1,2})?$/, `${label} must be a number with up to 2 decimals`)
    .transform(Number);

export const generateSchema = z.object({ month: monthField });

export const feeRecordSchema = z.object({
  student_id: z.uuid({ error: "Choose a student" }),
  month: monthField,
  base_fee: money("Fee").optional(),
  notes: z.string().max(500, "Keep notes under 500 characters").optional(),
});

export const paymentSchema = z.object({
  fee_id: z.uuid({ error: "Unknown fee record" }),
  amount: money("Amount").refine((n) => n > 0, "Amount must be more than zero"),
  mode: z.enum(PAYMENT_MODES, { error: "Choose how it was paid" }),
  paid_on: z.iso.date({ error: "Use a valid date" }).optional(),
  reference: z.string().max(100, "Reference is too long").optional(),
  notes: z.string().max(500, "Keep notes under 500 characters").optional(),
});

export const voidSchema = z.object({
  id: z.uuid({ error: "Unknown record" }),
  reason: z.string({ error: "A reason is required" }).min(3, "Please give a short reason").max(500),
});

export const rejectProofSchema = z.object({
  id: z.uuid({ error: "Unknown screenshot" }),
  reason: z.string({ error: "Tell the student why" }).min(3, "Please give a short reason").max(300, "Keep it under 300 characters"),
});
