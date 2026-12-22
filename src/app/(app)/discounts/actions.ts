"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { failure, formToObject, friendlyDbError, fromZod, success, type ActionState } from "@/lib/actions";
import { toMonthStart } from "@/lib/format";

const month = z
  .string({ error: "Choose a month" })
  .regex(/^\d{4}-(0[1-9]|1[0-2])(-01)?$/, "Choose a month");

const requestSchema = z
  .object({
    student_id: z.uuid({ error: "Choose a student" }),
    discount_type: z.enum(["fixed", "percent"], { error: "Choose a discount type" }),
    value: z.coerce
      .number({ error: "Enter the discount amount" })
      .positive("Discount must be more than 0")
      .max(1_000_000, "That amount is too large"),
    reason: z.string({ error: "A reason is required" }).min(3, "Please give a short reason").max(500),
    from_month: month,
    to_month: month.optional(),
  })
  .refine((d) => d.discount_type !== "percent" || d.value <= 100, {
    error: "A percentage cannot be more than 100",
    path: ["value"],
  })
  .refine((d) => !d.to_month || d.to_month.slice(0, 7) >= d.from_month.slice(0, 7), {
    error: "The end month must be the same as or after the start month",
    path: ["to_month"],
  });

/** Discounts change fee records, dues and the dashboard, so refresh all of them. */
function revalidateDiscountPages() {
  revalidatePath("/discounts");
  revalidatePath("/students", "layout");
  revalidatePath("/fees", "layout");
  revalidatePath("/");
}

export async function requestDiscount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = requestSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;

  const from = toMonthStart(d.from_month);
  const to = toMonthStart(d.to_month ?? d.from_month);
  if (!from || !to) return failure("Choose a valid month.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_discount", {
    p_student_id: d.student_id,
    p_discount_type: d.discount_type,
    p_value: d.value,
    p_reason: d.reason,
    p_from_month: from,
    p_to_month: to,
  });
  if (error) return failure(friendlyDbError(error));

  revalidateDiscountPages();
  return success(
    data?.status === "approved"
      ? "Discount applied. Fee records for those months are updated."
      : "Discount request sent to admin for approval.",
  );
}

const decideSchema = z.object({
  id: z.uuid(),
  decision: z.enum(["approve", "reject"]),
  note: z.string().max(500).optional(),
});

export async function decideDiscount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("admin");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = decideSchema.safeParse(formToObject(formData));
  if (!parsed.success) return failure("Invalid request.");
  const approve = parsed.data.decision === "approve";

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_discount", {
    p_discount_id: parsed.data.id,
    p_approve: approve,
    p_note: parsed.data.note ?? null,
  });
  if (error) return failure(friendlyDbError(error));

  revalidateDiscountPages();
  return success(approve ? "Discount approved. Fee records are updated." : "Discount rejected.");
}

const cancelSchema = z.object({
  id: z.uuid(),
  reason: z.string({ error: "A reason is required" }).min(3, "Please give a short reason").max(500),
});

export async function cancelDiscount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("admin");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = cancelSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_discount", {
    p_discount_id: parsed.data.id,
    p_reason: parsed.data.reason,
  });
  if (error) return failure(friendlyDbError(error));

  revalidateDiscountPages();
  return success("Discount cancelled. Fee records are updated.");
}
