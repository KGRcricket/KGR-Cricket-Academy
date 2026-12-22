"use server";

import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { failure, formToObject, friendlyDbError, fromZod, success, type ActionState } from "@/lib/actions";
import type { AppRole } from "@/lib/database.types";
import { formatMoney, formatMonth } from "@/lib/format";
import { feeRecordSchema, generateSchema, paymentSchema, voidSchema, type PaymentActionState } from "./schema";

/** Fee changes show up on fees, student profiles, the dashboard and reports. */
function revalidateMoneyPages() {
  revalidatePath("/", "layout");
}

async function guard(min: AppRole): Promise<ActionState | null> {
  try {
    await assertRole(min);
    return null;
  } catch (e) {
    return failure((e as Error).message);
  }
}

export async function generateFees(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await guard("staff");
  if (denied) return denied;
  const parsed = generateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { data: count, error } = await supabase.rpc("generate_monthly_fees", { p_fee_month: parsed.data.month });
  if (error) return failure(friendlyDbError(error));

  revalidateMoneyPages();
  const month = formatMonth(parsed.data.month);
  const n = Number(count ?? 0);
  return success(
    n === 0
      ? `All active students already have a fee record for ${month}.`
      : `Created ${n} fee record${n === 1 ? "" : "s"} for ${month}.`,
  );
}

export async function createFeeRecord(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await guard("staff");
  if (denied) return denied;
  const parsed = feeRecordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_fee_record", {
    p_student_id: parsed.data.student_id,
    p_fee_month: parsed.data.month,
    p_base_fee: parsed.data.base_fee ?? null,
    p_notes: parsed.data.notes ?? null,
  });
  if (error) return failure(friendlyDbError(error));

  revalidateMoneyPages();
  return success(`Fee record added for ${formatMonth(data?.fee_month ?? parsed.data.month)}.`);
}

export async function recordPayment(_prev: ActionState, formData: FormData): Promise<PaymentActionState> {
  const denied = await guard("staff");
  if (denied) return denied;
  const parsed = paymentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_payment", {
    p_fee_id: d.fee_id,
    p_amount: d.amount,
    p_mode: d.mode,
    p_paid_on: d.paid_on ?? null,
    p_reference: d.reference ?? null,
    p_notes: d.notes ?? null,
  });
  if (error) return failure(friendlyDbError(error));
  if (!data) return failure("Payment was not saved. Please try again.");

  revalidateMoneyPages();
  return {
    ...success(`${formatMoney(data.amount)} received. Receipt ${data.receipt_no}.`),
    paymentId: data.id,
    receiptNo: data.receipt_no,
  };
}

export async function voidPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await guard("admin");
  if (denied) return denied;
  const parsed = voidSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_payment", { p_payment_id: parsed.data.id, p_reason: parsed.data.reason });
  if (error) return failure(friendlyDbError(error));

  revalidateMoneyPages();
  return success("Payment voided. The fee balance has been updated.");
}

export async function voidFeeRecord(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await guard("admin");
  if (denied) return denied;
  const parsed = voidSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_fee_record", { p_fee_id: parsed.data.id, p_reason: parsed.data.reason });
  if (error) return failure(friendlyDbError(error));

  revalidateMoneyPages();
  return success("Fee record voided.");
}
