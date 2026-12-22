"use client";

import { useState } from "react";
import { ArrowLeftRightIcon, PencilIcon, PlusIcon } from "lucide-react";
import { ActionForm } from "@/components/form/action-form";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { SubmitButton } from "@/components/form/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { StockItemRow, StockTxnType } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { createItem, recordStockTxn, setItemActive, updateItem } from "./actions";

export type StockItemOption = {
  id: string;
  name: string;
  unit: string;
  balance: number;
  sale_price: number | null;
  cost_price: number | null;
};

export type StudentOption = { id: string; label: string };

const TYPE_OPTIONS: { value: StockTxnType; label: string; hint: string }[] = [
  { value: "stock_in", label: "Stock in (purchase)", hint: "New stock received. Adds to the balance." },
  { value: "issue", label: "Issue", hint: "Given to a student or coach. Reduces the balance." },
  { value: "sale", label: "Sale", hint: "Sold to a student or walk-in buyer. Reduces the balance." },
  { value: "usage", label: "Usage (academy use)", hint: "Used up in training. Reduces the balance." },
  { value: "adjustment", label: "Adjustment (admin)", hint: "Correct the balance after a count. Note required." },
];

/** Record a stock movement: stock in, issue, sale, usage, or (admin) adjustment. */
export function RecordStockTxnDialog({
  items,
  students,
  defaultItemId,
  defaultType,
  defaultStudentId,
  isAdmin,
  today,
  trigger,
}: {
  items: StockItemOption[];
  students: StudentOption[];
  defaultItemId?: string;
  defaultType?: StockTxnType;
  defaultStudentId?: string;
  isAdmin: boolean;
  today: string;
  trigger?: React.ReactElement;
}) {
  return (
    <FormDialog
      title="Record stock movement"
      description="Stock in, issue, sale or usage. The balance updates straight away."
      action={recordStockTxn}
      trigger={
        trigger ?? (
          <Button variant="outline">
            <ArrowLeftRightIcon /> Record movement
          </Button>
        )
      }
    >
      <StockTxnFields
        items={items}
        students={students}
        defaultItemId={defaultItemId}
        defaultType={defaultType}
        defaultStudentId={defaultStudentId}
        isAdmin={isAdmin}
        today={today}
      />
    </FormDialog>
  );
}

/** Rendered only while the dialog is open, so its state resets on every open. */
function StockTxnFields({
  items,
  students,
  defaultItemId,
  defaultType,
  defaultStudentId,
  isAdmin,
  today,
}: {
  items: StockItemOption[];
  students: StudentOption[];
  defaultItemId?: string;
  defaultType?: StockTxnType;
  defaultStudentId?: string;
  isAdmin: boolean;
  today: string;
}) {
  const types = TYPE_OPTIONS.filter((t) => isAdmin || t.value !== "adjustment");
  const initialType = defaultType && types.some((t) => t.value === defaultType) ? defaultType : "stock_in";
  const [type, setType] = useState<StockTxnType>(initialType);
  const [itemId, setItemId] = useState(defaultItemId ?? "");

  const item = items.find((i) => i.id === itemId);
  const unit = item?.unit ?? "";
  const isOut = type === "issue" || type === "sale" || type === "usage";
  const showPrice = type === "stock_in" || type === "sale";
  const showStudent = type === "issue" || type === "sale";
  const showIssuedTo = type === "issue" || type === "usage";
  const defaultPrice = type === "sale" ? item?.sale_price : type === "stock_in" ? item?.cost_price : null;

  return (
    <>
      {defaultItemId ? (
        <>
          <input type="hidden" name="item_id" value={defaultItemId} />
          {item ? <p className="font-medium">{item.name}</p> : null}
        </>
      ) : (
        <Field name="item_id" label="Item" required>
          <NativeSelect
            id="item_id"
            name="item_id"
            className="w-full"
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            required
          >
            <NativeSelectOption value="" disabled>
              Choose an item…
            </NativeSelectOption>
            {items.map((i) => (
              <NativeSelectOption key={i.id} value={i.id}>
                {i.name} ({i.balance} {i.unit})
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}

      {item ? (
        <p
          className={cn(
            "-mt-2 text-sm",
            item.balance <= 0 ? "font-medium text-red-700 dark:text-red-400" : "text-muted-foreground",
          )}
        >
          Available: {item.balance} {item.unit}
        </p>
      ) : null}

      <Field name="txn_type" label="Type" hint={types.find((t) => t.value === type)?.hint} required>
        <NativeSelect
          id="txn_type"
          name="txn_type"
          className="w-full"
          value={type}
          onChange={(e) => setType(e.target.value as StockTxnType)}
        >
          {types.map((t) => (
            <NativeSelectOption key={t.value} value={t.value}>
              {t.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field
          name="quantity"
          label={unit ? `Quantity (${unit})` : "Quantity"}
          hint={type === "adjustment" ? "Use − to reduce, e.g. -3" : undefined}
          required
        >
          <Input
            key={type === "adjustment" ? "signed" : "positive"}
            id="quantity"
            name="quantity"
            type="number"
            inputMode={type === "adjustment" ? "text" : "numeric"}
            step={1}
            min={type === "adjustment" ? undefined : 1}
            max={isOut && item ? Math.max(item.balance, 1) : undefined}
            required
          />
        </Field>
        <Field name="txn_date" label="Date" required>
          <Input id="txn_date" name="txn_date" type="date" max={today} defaultValue={today} required />
        </Field>
      </div>

      {showPrice ? (
        <Field
          name="unit_price"
          label={type === "sale" ? "Sale price per unit (₹)" : "Cost per unit (₹)"}
          hint={
            defaultPrice != null
              ? `Leave blank to use ${formatMoney(defaultPrice)} (item's ${type === "sale" ? "sale" : "cost"} price).`
              : "Optional."
          }
        >
          <Input id="unit_price" name="unit_price" type="number" inputMode="decimal" min={0} step="0.01" />
        </Field>
      ) : null}

      {showStudent ? (
        defaultStudentId ? (
          <input type="hidden" name="student_id" value={defaultStudentId} />
        ) : (
          <Field
            name="student_id"
            label="Student"
            hint={type === "sale" ? "Optional — leave blank for a walk-in buyer." : "Or fill in “Issued to” below."}
          >
            <NativeSelect id="student_id" name="student_id" className="w-full" defaultValue="">
              <NativeSelectOption value="">— None —</NativeSelectOption>
              {students.map((s) => (
                <NativeSelectOption key={s.id} value={s.id}>
                  {s.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )
      ) : null}

      {showIssuedTo ? (
        <Field name="issued_to" label="Issued to" hint="Coach or staff name">
          <Input id="issued_to" name="issued_to" maxLength={120} />
        </Field>
      ) : null}

      {type === "stock_in" ? (
        <div className="grid grid-cols-2 gap-3">
          <Field name="supplier" label="Supplier">
            <Input id="supplier" name="supplier" maxLength={120} />
          </Field>
          <Field name="reference" label="Bill / reference no.">
            <Input id="reference" name="reference" maxLength={120} />
          </Field>
        </div>
      ) : type === "sale" ? (
        <Field name="reference" label="Receipt / bill no.">
          <Input id="reference" name="reference" maxLength={120} />
        </Field>
      ) : null}

      <Field name="notes" label="Notes" required={type === "adjustment"}>
        <Textarea
          id="notes"
          name="notes"
          rows={2}
          maxLength={1000}
          required={type === "adjustment"}
          placeholder={type === "adjustment" ? "Why is the balance being corrected?" : undefined}
        />
      </Field>

      <SubmitButton pendingText="Saving…">Save</SubmitButton>
    </>
  );
}

const CATEGORY_SUGGESTIONS = ["Balls", "Bats", "Protective gear", "Clothing", "Training equipment", "General"];

/** Add a new stock item, or edit an existing one (pass `item`). */
export function StockItemDialog({ item, trigger }: { item?: StockItemRow; trigger?: React.ReactElement }) {
  return (
    <FormDialog
      title={item ? `Edit ${item.name}` : "Add stock item"}
      description={
        item ? `${item.sku} · The item code cannot be changed.` : "An item code is created automatically. Add quantity with “Stock in”."
      }
      action={item ? updateItem : createItem}
      trigger={
        trigger ??
        (item ? (
          <Button variant="outline">
            <PencilIcon /> Edit
          </Button>
        ) : (
          <Button>
            <PlusIcon /> Add item
          </Button>
        ))
      }
    >
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <Field name="name" label="Name" required>
        <Input id="name" name="name" defaultValue={item?.name} required minLength={2} maxLength={120} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field name="category" label="Category">
          <Input
            id="category"
            name="category"
            list="stock-category-suggestions"
            defaultValue={item?.category ?? "General"}
            maxLength={60}
          />
          <datalist id="stock-category-suggestions">
            {CATEGORY_SUGGESTIONS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field name="unit" label="Unit" hint="e.g. pcs, pairs, box">
          <Input id="unit" name="unit" defaultValue={item?.unit ?? "pcs"} maxLength={20} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field name="cost_price" label="Cost price (₹)">
          <Input
            id="cost_price"
            name="cost_price"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            defaultValue={item?.cost_price ?? ""}
          />
        </Field>
        <Field name="sale_price" label="Sale price (₹)">
          <Input
            id="sale_price"
            name="sale_price"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            defaultValue={item?.sale_price ?? ""}
          />
        </Field>
      </div>
      <Field name="reorder_level" label="Reorder level" hint="Shown as low stock at or below this number.">
        <Input
          id="reorder_level"
          name="reorder_level"
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          defaultValue={item?.reorder_level ?? 0}
        />
      </Field>
      <Field name="notes" label="Notes">
        <Textarea id="notes" name="notes" rows={2} maxLength={1000} defaultValue={item?.notes ?? ""} />
      </Field>
      {item ? (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={item.active} className="mt-0.5 size-4" />
          <span>
            Active
            <span className="block text-xs text-muted-foreground">Inactive items are hidden from lists. History is kept.</span>
          </span>
        </label>
      ) : null}
      <SubmitButton pendingText="Saving…">{item ? "Save changes" : "Add item"}</SubmitButton>
    </FormDialog>
  );
}

/** One-click activate / deactivate button for an item. */
export function ItemActiveToggle({ id, active }: { id: string; active: boolean }) {
  return (
    <ActionForm action={setItemActive} className="contents">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <SubmitButton variant={active ? "ghost" : "outline"} className={active ? "text-destructive" : undefined} pendingText="Saving…">
        {active ? "Deactivate" : "Activate"}
      </SubmitButton>
    </ActionForm>
  );
}
