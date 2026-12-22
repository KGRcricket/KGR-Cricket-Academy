import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { ReceiptView } from "./receipt-view";

export const metadata: Metadata = { title: "Fee receipt" };

export default async function ReceiptPage({ params }: PageProps<"/fees/receipt/[paymentId]">) {
  await requireRole("viewer");
  const { paymentId } = await params;
  return <ReceiptView paymentId={paymentId} backHref={(feeId) => `/fees/${feeId}`} backLabel="Back to fee record" />;
}
