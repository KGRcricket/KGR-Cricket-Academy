import type { Metadata } from "next";
import Link from "next/link";
import { ImageIcon, ReceiptTextIcon } from "lucide-react";
import { MonthPicker } from "@/components/month-picker";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { hasRole, requireRole } from "@/lib/auth";
import { BRAND_NAME } from "@/lib/brand";
import type { FeeStatus } from "@/lib/database.types";
import { currentMonthKey, formatMoney, formatMonth, todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AddFeeRecordDialog } from "./fee-dialogs";
import { FeesTable } from "./fees-table";
import { GenerateFeesButton } from "./generate-fees-button";

export const metadata: Metadata = { title: "Fees" };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "due", label: "Still due" },
  { key: "unpaid", label: "Not paid" },
  { key: "partial", label: "Part paid" },
  { key: "paid", label: "Paid" },
  { key: "void", label: "Cancelled" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

export default async function FeesPage({ searchParams }: PageProps<"/fees">) {
  const session = await requireRole("viewer");
  const canStaff = hasRole(session, "staff");
  const sp = await searchParams;

  const month = typeof sp.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) ? sp.month : currentMonthKey();
  const monthStart = `${month}-01`;
  const status: FilterKey = FILTERS.some((f) => f.key === sp.status) ? (sp.status as FilterKey) : "all";

  const supabase = await createClient();
  const [{ data: fees, error }, { data: settings }, { data: students }, { data: waiting }] = await Promise.all([
    supabase.from("v_fee_records").select("*").eq("fee_month", monthStart).order("student_name"),
    supabase.from("academy_settings").select("academy_name").maybeSingle(),
    canStaff
      ? supabase.from("students").select("id, student_code, full_name, status").order("full_name")
      : Promise.resolve({ data: [] as { id: string; student_code: string; full_name: string; status: string }[] }),
    supabase.from("v_payment_proofs").select("id").eq("status", "waiting").limit(99),
  ]);
  const toCheck = waiting?.length ?? 0;

  const all = fees ?? [];
  const live = all.filter((f) => f.status !== "void");
  const sum = (key: "payable" | "amount_paid" | "outstanding") => live.reduce((t, f) => t + Number(f[key] ?? 0), 0);
  const count = (s: FeeStatus) => live.filter((f) => f.status === s).length;
  const expected = sum("payable");
  const collected = sum("amount_paid");
  const outstanding = sum("outstanding");
  const rows =
    status === "all" ? live : status === "due" ? live.filter((f) => Number(f.outstanding) > 0) : all.filter((f) => f.status === status);

  const link = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const next = { month, status: status === "all" ? undefined : status, ...patch };
    Object.entries(next).forEach(([k, v]) => v && v !== "all" && params.set(k, v));
    return `/fees?${params.toString()}`;
  };

  const studentOptions = (students ?? []).map((s) => ({
    id: s.id,
    label: `${s.full_name} (${s.student_code})${s.status === "inactive" ? " — inactive" : ""}`,
  }));

  return (
    <>
      <PageHeader
        title="Fees"
        description="See who has paid, and take payments."
        actions={
          <>
            <Link href="/fees/payments" className={buttonVariants({ variant: "outline" })}>
              <ReceiptTextIcon /> All receipts
            </Link>
            {canStaff ? (
              <>
                <Link href="/fees/screenshots" className={buttonVariants({ variant: toCheck ? "default" : "outline" })}>
                  <ImageIcon /> <span className="sm:hidden">Screenshots</span>
                  <span className="max-sm:hidden">Payment screenshots</span>{toCheck ? ` (${toCheck})` : ""}
                </Link>
                <AddFeeRecordDialog students={studentOptions} defaultMonth={month} />
                <GenerateFeesButton month={month} quiet={all.length > 0} />
              </>
            ) : null}
          </>
        }
      />

      <div className="mb-4">
        <MonthPicker value={month} />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total fees" value={formatMoney(expected)} hint={`${live.length} students · ${formatMonth(monthStart)}`} />
        <StatCard label="Received" value={formatMoney(collected)} tone="good" />
        <StatCard label="Still due" value={formatMoney(outstanding)} tone={outstanding > 0 ? "bad" : undefined} />
        <StatCard label="Students paid" value={`${count("paid")} of ${live.length}`} hint={`${count("partial")} part paid · ${count("unpaid")} not paid`} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={link({ status: f.key })}
            className={buttonVariants({ variant: status === f.key ? "default" : "outline", size: "sm" })}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load fees: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <>
          {all.length === 0 && canStaff ? (
            <p className="mb-3 text-base">
              No fees for {formatMonth(monthStart)} yet. Press “Create fees” above to add them for all active students.
            </p>
          ) : null}
          <FeesTable
            fees={rows}
            canPay={canStaff}
            today={todayISO()}
            academyName={settings?.academy_name ?? BRAND_NAME}
            month={month}
          />
        </>
      )}
    </>
  );
}
