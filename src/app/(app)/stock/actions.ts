"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { failure, formToObject, friendlyDbError, fromZod, success, type ActionState } from "@/lib/actions";
import { STOCK_TXN_LABEL, todayISO } from "@/lib/format";

// ---------------------------------------------------------------------------
// Stock items (master data)
// ---------------------------------------------------------------------------

const money = z.coerce.number({ error: "Enter a valid amount" }).min(0, "Cannot be negative").max(10_000_000);

const itemSchema = z.object({
  name: z.string({ error: "Name is required" }).min(2, "Name is too short").max(120),
  category: z.string().max(60).default("General"),
  unit: z.string().max(20).default("pcs"),
  cost_price: money.optional(),
  sale_price: money.optional(),
  reorder_level: z.coerce
    .number({ error: "Enter a whole number" })
    .int("Enter a whole number")
    .min(0, "Cannot be negative")
    .default(0),
  notes: z.string().max(1000).optional(),
});

function toItemRow(d: z.infer<typeof itemSchema>) {
  return {
    name: d.name,
    category: d.category,
    unit: d.unit,
    cost_price: d.cost_price ?? null,
    sale_price: d.sale_price ?? null,
    reorder_level: d.reorder_level,
    notes: d.notes ?? null,
  };
}

function revalidateStock(studentId?: string | null) {
  revalidatePath("/stock", "layout");
  revalidatePath("/");
  if (studentId) revalidatePath(`/students/${studentId}`);
}

function itemDbError(error: { message?: string; code?: string }) {
  if (error.code === "23505" || /duplicate key/i.test(error.message ?? "")) {
    return "An item with this name already exists.";
  }
  return friendlyDbError(error);
}

export async function createItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = itemSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.from("stock_items").insert(toItemRow(parsed.data));
  if (error) return failure(itemDbError(error));

  revalidateStock();
  return success(`${parsed.data.name} added. Record a "Stock in" to add quantity.`);
}

export async function updateItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const values = formToObject(formData);
  const id = z.uuid().safeParse(values.id);
  if (!id.success) return failure("Unknown item.");
  const parsed = itemSchema.safeParse(values);
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("stock_items")
    .update({ ...toItemRow(parsed.data), active: values.active === "on" })
    .eq("id", id.data);
  if (error) return failure(itemDbError(error));

  revalidateStock();
  return success(`${parsed.data.name} updated.`);
}

export async function setItemActive(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = z
    .object({ id: z.uuid(), active: z.enum(["true", "false"]) })
    .safeParse(formToObject(formData));
  if (!parsed.success) return failure("Invalid request.");
  const active = parsed.data.active === "true";

  const supabase = await createClient();
  const { error } = await supabase.from("stock_items").update({ active }).eq("id", parsed.data.id);
  if (error) return failure(friendlyDbError(error));

  revalidateStock();
  return success(active ? "Item activated." : "Item deactivated. Its history is kept.");
}

// ---------------------------------------------------------------------------
// Stock movements
// ---------------------------------------------------------------------------

const txnSchema = z
  .object({
    item_id: z.uuid({ error: "Choose an item" }),
    txn_type: z.enum(["stock_in", "issue", "sale", "usage", "adjustment"], { error: "Choose a type" }),
    quantity: z.coerce
      .number({ error: "Enter a quantity" })
      .int("Enter a whole number")
      .refine((n) => n !== 0, "Quantity cannot be 0"),
    unit_price: money.optional(),
    student_id: z.uuid({ error: "Choose a student" }).optional(),
    issued_to: z.string().max(120).optional(),
    supplier: z.string().max(120).optional(),
    reference: z.string().max(120).optional(),
    txn_date: z.iso.date("Use a valid date").optional(),
    notes: z.string().max(1000).optional(),
  })
  .refine((d) => d.txn_type === "adjustment" || d.quantity > 0, {
    error: "Quantity must be more than 0",
    path: ["quantity"],
  })
  .refine((d) => d.txn_type !== "adjustment" || !!d.notes, {
    error: "A note is required for adjustments",
    path: ["notes"],
  })
  .refine((d) => d.txn_type !== "issue" || !!d.student_id || !!d.issued_to, {
    error: "Choose a student or enter who it was issued to",
    path: ["issued_to"],
  });

export async function recordStockTxn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = formToObject(formData);
  try {
    await assertRole(values.txn_type === "adjustment" ? "admin" : "staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = txnSchema.safeParse(values);
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;

  const today = todayISO();
  if (d.txn_date && d.txn_date > today) {
    return failure("Please fix the highlighted fields.", { txn_date: ["Date cannot be in the future"] });
  }

  // Only keep the fields that make sense for this type.
  const t = d.txn_type;
  const studentId = t === "issue" || t === "sale" ? (d.student_id ?? null) : null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_stock_txn", {
    p_item_id: d.item_id,
    p_txn_type: t,
    p_quantity: d.quantity,
    p_unit_price: t === "stock_in" || t === "sale" ? (d.unit_price ?? null) : null,
    p_student_id: studentId,
    p_issued_to: t === "issue" || t === "usage" ? (d.issued_to ?? null) : null,
    p_supplier: t === "stock_in" ? (d.supplier ?? null) : null,
    p_reference: t === "stock_in" || t === "sale" ? (d.reference ?? null) : null,
    p_txn_date: d.txn_date ?? today,
    p_notes: d.notes ?? null,
  });
  if (error) return failure(friendlyDbError(error));

  revalidateStock(studentId);
  const change = data?.qty_change ?? (t === "stock_in" ? d.quantity : -d.quantity);
  return success(`${STOCK_TXN_LABEL[t]} saved (${change > 0 ? "+" : "−"}${Math.abs(change)}).`);
}

export async function voidStockTxn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertRole("admin");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = z
    .object({
      id: z.uuid(),
      reason: z.string({ error: "A reason is required" }).min(3, "Please give a short reason").max(500),
    })
    .safeParse(formToObject(formData));
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_stock_txn", { p_txn_id: parsed.data.id, p_reason: parsed.data.reason });
  if (error) return failure(friendlyDbError(error));

  revalidateStock();
  return success("Entry cancelled. Stock updated.");
}
