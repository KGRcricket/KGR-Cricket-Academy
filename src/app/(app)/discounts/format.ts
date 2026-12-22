import type { DiscountType } from "@/lib/database.types";
import { formatMoney, formatMonth } from "@/lib/format";

/** "20%" or "₹500" */
export function discountValueLabel(type: DiscountType, value: number): string {
  return type === "percent" ? `${Number(value)}%` : formatMoney(value);
}

/** "Mar 2026" or "Mar 2026 – Jun 2026" */
export function monthRangeLabel(from: string, to: string): string {
  return from.slice(0, 7) === to.slice(0, 7) ? formatMonth(from) : `${formatMonth(from)} – ${formatMonth(to)}`;
}
