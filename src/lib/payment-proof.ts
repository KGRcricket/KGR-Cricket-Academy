import { z } from "zod";

/** How a student can pay without coming to the desk. */
export const PROOF_MODES = ["upi", "bank_transfer", "card", "other"] as const;

/** The details of a payment on a screenshot, typed by the student or confirmed by staff. */
export const proofSchema = z.object({
  amount: z
    .string({ error: "Enter the amount" })
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a number, for example 2000")
    .transform(Number)
    .refine((n) => n > 0, "Amount must be more than zero"),
  paid_on: z.iso.date({ error: "Choose the date" }),
  mode: z.enum(PROOF_MODES, { error: "Choose how it was paid" }),
  reference: z
    .string({ error: "Enter the payment number" })
    .transform((v) => v.replace(/\s+/g, ""))
    .pipe(z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_/-]{5,49}$/, "Use the 6 to 50 letters and numbers shown on the payment")),
});
