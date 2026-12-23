import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon, CircleCheckIcon } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import type { VPaymentProof } from "@/lib/database.types";
import { formatDate, formatMoney, formatMonth } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Payment screenshots" };

const RECENT = 20;

export default async function ScreenshotsPage() {
  await requireRole("staff");
  const supabase = await createClient();
  const [waiting, decided] = await Promise.all([
    supabase.from("v_payment_proofs").select("*").eq("status", "waiting").order("created_at"),
    supabase.from("v_payment_proofs").select("*").neq("status", "waiting").order("decided_at", { ascending: false }).limit(RECENT),
  ]);
  const error = waiting.error ?? decided.error;

  return (
    <>
      <BackLink href="/fees">Fees</BackLink>
      <PageHeader title="Payment screenshots" description="Students send these after paying by UPI or bank. Check each one to make the receipt." />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load screenshots: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>To check ({waiting.data?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent>
              {waiting.data?.length ? (
                <ProofList proofs={waiting.data} />
              ) : (
                <p className="flex items-center gap-2 text-base">
                  <CircleCheckIcon className="size-5 text-emerald-700" /> Nothing to check right now.
                </p>
              )}
            </CardContent>
          </Card>
          {decided.data?.length ? (
            <Card>
              <CardHeader>
                <CardTitle>Checked lately</CardTitle>
              </CardHeader>
              <CardContent>
                <ProofList proofs={decided.data} />
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </>
  );
}

function ProofList({ proofs }: { proofs: VPaymentProof[] }) {
  return (
    <ul className="divide-y">
      {proofs.map((p) => (
        <li key={p.id}>
          <Link
            href={`/fees/screenshots/${p.id}`}
            className="-mx-2 flex min-h-16 items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-semibold">{p.student_name}</span>
              <span className="block text-sm text-muted-foreground">
                {formatMonth(p.fee_month)} fee · sent {formatDate(p.created_at)}
              </span>
              <span className="block text-sm break-all text-muted-foreground">{p.reference}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-base font-semibold tabular-nums">{formatMoney(p.amount)}</span>
              {p.status === "waiting" ? null : (
                <span className={cn("block text-sm font-semibold", p.status === "accepted" ? "text-emerald-700" : "text-red-700")}>
                  {p.status === "accepted" ? "Accepted" : "Not accepted"}
                </span>
              )}
            </span>
            <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
