import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { ReceiptView } from "../../../(app)/fees/receipt/[paymentId]/receipt-view";

export const metadata: Metadata = { title: "Fee receipt" };

export default async function PortalReceiptPage({ params }: PageProps<"/portal/receipt/[paymentId]">) {
  await requireStudent();
  const { paymentId } = await params;
  // RLS returns nothing for another student's payment, so that shows "Not found".
  return <ReceiptView paymentId={paymentId} backHref={() => "/portal/payments"} backLabel="Back to receipts" />;
}
