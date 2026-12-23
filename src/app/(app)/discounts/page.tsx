import type { Metadata } from "next";
import Link from "next/link";
import { InfoIcon } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { hasRole, requireRole } from "@/lib/auth";
import type { DiscountStatus } from "@/lib/database.types";
import { currentMonthKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { RequestDiscountDialog } from "./discount-dialogs";
import { DiscountsTable } from "./discounts-table";

export const metadata: Metadata = { title: "Discounts" };

const FILTERS = [
  { key: "pending", label: "Waiting" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

export default async function DiscountsPage({ searchParams }: PageProps<"/discounts">) {
  const session = await requireRole("viewer");
  const isStaff = hasRole(session, "staff");
  const isAdmin = hasRole(session, "admin");
  const sp = await searchParams;

  const supabase = await createClient();
  const { count: pendingCount } = await supabase
    .from("discounts")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  const pending = pendingCount ?? 0;

  const requested = typeof sp.status === "string" ? sp.status : undefined;
  const status: FilterKey = FILTERS.some((f) => f.key === requested)
    ? (requested as FilterKey)
    : pending > 0
      ? "pending"
      : "all";

  let query = supabase.from("v_discounts").select("*").order("requested_at", { ascending: false });
  if (status !== "all") query = query.eq("status", status as DiscountStatus);

  const [{ data: discounts, error }, { data: students }] = await Promise.all([
    query,
    isStaff
      ? supabase.from("students").select("id, full_name, student_code").eq("status", "active").order("full_name")
      : Promise.resolve({ data: [] as { id: string; full_name: string; student_code: string }[] }),
  ]);

  const studentOptions = (students ?? []).map((s) => ({ id: s.id, label: `${s.full_name} (${s.student_code})` }));

  return (
    <>
      <BackLink href="/" phoneOnly>Home</BackLink>
      <PageHeader
        title="Discounts"
        description="Reduce a student's fee for one or more months."
        actions={
          isStaff ? (
            <RequestDiscountDialog students={studentOptions} defaultMonth={currentMonthKey()} isAdmin={isAdmin} />
          ) : null
        }
      />

      <Alert className="mb-4">
        <InfoIcon />
        <AlertDescription>
          When staff ask for a discount, an admin must approve it. The student&apos;s fee is then reduced automatically.
        </AlertDescription>
      </Alert>

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/discounts?status=${f.key}`}
            className={buttonVariants({ variant: status === f.key ? "default" : "outline", size: "sm" })}
          >
            {f.label}
            {f.key === "pending" && pending > 0 ? (
              <span className="ml-1 rounded-full bg-amber-100 px-2 text-xs font-bold text-amber-900 tabular-nums">
                {pending}
              </span>
            ) : null}
          </Link>
        ))}
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load discounts: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <DiscountsTable discounts={discounts ?? []} isAdmin={isAdmin} />
      )}
    </>
  );
}
