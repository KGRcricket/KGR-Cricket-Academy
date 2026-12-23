import type { Metadata } from "next";
import { ReceiptTextIcon } from "lucide-react";
import { formatDate, formatMoney, formatMonth, PAYMENT_MODE_LABEL } from "@/lib/format";
import { getPortalData } from "../data";
import { EmptyState, LinkRow, Panel, PortalTitle } from "../ui";

export const metadata: Metadata = { title: "Receipts" };

export default async function PortalPayments() {
  const { payments } = await getPortalData();
  const total = payments.reduce((s, p) => s + Number(p.amount), 0);

  // Group by year so long histories stay easy to scan.
  const byYear = new Map<string, typeof payments>();
  for (const p of payments) {
    const y = p.paid_on.slice(0, 4);
    byYear.set(y, [...(byYear.get(y) ?? []), p]);
  }

  return (
    <>
      <PortalTitle
        title="Payments & receipts"
        subtitle={payments.length ? `${payments.length} ${payments.length === 1 ? "payment" : "payments"} · ${formatMoney(total)} in total` : undefined}
      />

      {payments.length === 0 ? (
        <Panel>
          <EmptyState icon={<ReceiptTextIcon />} title="No payments yet" text="When you pay at the academy, your receipt shows up here." />
        </Panel>
      ) : (
        <div className="grid gap-5">
          {[...byYear.entries()].map(([year, list]) => (
            <Panel key={year} title={year} action={<span className="text-sm text-muted-foreground tabular-nums">{formatMoney(list.reduce((s, p) => s + Number(p.amount), 0))}</span>}>
              <div className="-mx-2 grid divide-y">
                {list.map((p) => (
                  <LinkRow
                    key={p.id}
                    href={`/portal/receipt/${p.id}`}
                    icon={<ReceiptTextIcon />}
                    title={`${formatMonth(p.fee_month)} fee`}
                    subtitle={`${formatDate(p.paid_on)} · ${PAYMENT_MODE_LABEL[p.mode] ?? p.mode} · ${p.receipt_no}`}
                    end={formatMoney(p.amount)}
                  />
                ))}
              </div>
            </Panel>
          ))}
          <p className="px-1 text-xs text-muted-foreground">Open a receipt and tap “Print / Save as PDF” to keep a copy.</p>
        </div>
      )}
    </>
  );
}
