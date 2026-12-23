import type { VFeeRecord } from "@/lib/database.types";
import { formatMoney, formatMonth, phoneForWhatsApp } from "@/lib/format";

/** Opens WhatsApp with a reminder to the parent; null when nothing is due or there is no phone number. */
export function feeReminderLink(fee: VFeeRecord, academyName: string): string | null {
  if ((fee.status !== "unpaid" && fee.status !== "partial") || !fee.guardian_phone) return null;
  const text =
    `Namaste ${fee.guardian_name || ""}, this is a gentle reminder from ${academyName}. ` +
    `The fee of ${formatMoney(fee.outstanding)} for ${fee.student_name} for ${formatMonth(fee.fee_month)} is pending. ` +
    `Please pay at your earliest convenience. Kindly ignore if already paid. Thank you!`;
  return `https://wa.me/${phoneForWhatsApp(fee.guardian_phone)}?text=${encodeURIComponent(text)}`;
}
