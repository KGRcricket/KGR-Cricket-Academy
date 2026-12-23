"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { failure, formToObject, friendlyDbError, fromZod, success, type ActionState } from "@/lib/actions";
import { getSession } from "@/lib/auth";
import { proofSchema } from "@/lib/payment-proof";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 290_000; // the database takes 300,000

async function notAStudent(): Promise<ActionState | null> {
  const session = await getSession();
  if (!session) return failure("You are signed out. Please sign in again.");
  return session.profile.role === "student" ? null : failure("You don't have permission to do that.");
}

export async function sendPaymentProof(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await notAStudent();
  if (denied) return denied;
  const parsed = proofSchema.extend({ fee_id: z.uuid({ error: "Unknown fee" }) }).safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) return failure("Please choose your payment screenshot.");
  if (image.size > MAX_BYTES) return failure("This picture is too big. Please choose another one.");
  const bytes = Buffer.from(await image.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return failure("This file is not a picture. Please choose another one.");

  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_payment_proof", {
    p_fee_id: d.fee_id,
    p_amount: d.amount,
    p_mode: d.mode,
    p_paid_on: d.paid_on,
    p_reference: d.reference,
    p_image: bytes.toString("base64"),
  });
  if (error) return failure(friendlyDbError(error));
  revalidatePath("/", "layout");
  return success("Screenshot sent. You get your receipt after the academy checks it.");
}

export async function withdrawPaymentProof(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await notAStudent();
  if (denied) return denied;
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return failure("Unknown screenshot.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_payment_proof", { p_id: id.data });
  if (error) return failure(friendlyDbError(error));
  revalidatePath("/", "layout");
  return success("Screenshot taken back. You can send another one.");
}
