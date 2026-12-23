import type { Metadata } from "next";
import { ShirtIcon } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { formatDate, formatMoney, STOCK_TXN_LABEL } from "@/lib/format";
import { getPortalData } from "../data";
import { EmptyState, Panel, PortalTitle } from "../ui";

export const metadata: Metadata = { title: "Kit & items" };

export default async function PortalKit() {
  const { kit } = await getPortalData();
  const spent = kit
    .filter((x) => x.txn_type === "sale" && x.unit_price != null)
    .reduce((s, x) => s + Math.abs(x.qty_change) * Number(x.unit_price), 0);

  return (
    <>
      <BackLink href="/portal" phoneOnly>Home</BackLink>
      <PortalTitle title="Kit & items" subtitle={kit.length ? `Items given or sold to you · ${formatMoney(spent)} bought` : undefined} />

      {kit.length === 0 ? (
        <Panel>
          <EmptyState icon={<ShirtIcon />} title="No kit yet" text="Jerseys, balls and other items from the academy will show here." />
        </Panel>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {kit.map((x) => {
            const qty = Math.abs(x.qty_change);
            const amount = x.txn_type === "sale" && x.unit_price != null ? qty * Number(x.unit_price) : null;
            return (
              <article key={x.id} className="flex items-center gap-4 rounded-2xl border bg-card p-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <ShirtIcon className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{x.item_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {qty} {x.unit} · {STOCK_TXN_LABEL[x.txn_type] ?? x.txn_type} · {formatDate(x.txn_date)}
                  </p>
                </div>
                <span className="text-right text-sm font-semibold tabular-nums">{amount != null ? formatMoney(amount) : "Given"}</span>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
