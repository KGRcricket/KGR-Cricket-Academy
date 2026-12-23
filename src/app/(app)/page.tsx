import type { Metadata } from "next";
import { AlertTriangleIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { hasRole, requireRole } from "@/lib/auth";
import type { DashboardSummary } from "@/lib/database.types";
import { currentMonthKey, todayISO, toMonthStart } from "@/lib/format";
import { loadDayCounts } from "@/lib/attendance-data";
import { createClient } from "@/lib/supabase/server";
import { AdminHome } from "./dashboard/admin-home";
import { GetStarted } from "./dashboard/get-started";
import { n } from "./dashboard/parts";
import { StaffHome } from "./dashboard/staff-home";
import { ViewerHome } from "./dashboard/viewer-home";
import { ScreenshotsWaiting } from "./fees/screenshots/waiting-link";

export const metadata: Metadata = { title: "Home" };

/** Loads the numbers, then shows the home page made for the signed-in role. */
export default async function HomePage({ searchParams }: PageProps<"/">) {
  const session = await requireRole("viewer");
  const isAdmin = hasRole(session, "admin");
  const isStaff = hasRole(session, "staff");
  const sp = await searchParams;
  const picked = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) && toMonthStart(sp.month) ? sp.month : null;
  // Staff work on the current month, so their home page has no month to pick.
  const month = isStaff && !isAdmin ? currentMonthKey() : (picked ?? currentMonthKey());
  const today = todayISO();

  const supabase = await createClient();
  const [summaryRes, topRes, lowRes, todayRes, attendance, { data: screenshots }] = await Promise.all([
    supabase.rpc("dashboard_summary", { p_month: toMonthStart(month)! }),
    supabase
      .from("v_students")
      .select("id, full_name, outstanding, unpaid_months")
      .gt("outstanding", 0)
      .order("outstanding", { ascending: false })
      .limit(5),
    supabase.from("v_stock_items").select("id, name, balance").eq("is_low_stock", true).eq("active", true).order("balance").limit(5),
    supabase.from("v_payments").select("*").eq("paid_on", today).eq("voided", false).order("created_at", { ascending: false }),
    loadDayCounts(today),
    supabase.from("v_payment_proofs").select("id").eq("status", "waiting").limit(99),
  ]);

  const notice = (
    <>
      {sp.denied === "1" ? (
        <Alert variant="destructive" className="mb-4">
          <AlertTriangleIcon />
          <AlertDescription>You don&apos;t have permission to open that page.</AlertDescription>
        </Alert>
      ) : null}
      <ScreenshotsWaiting count={screenshots?.length ?? 0} />
    </>
  );

  const error = summaryRes.error ?? topRes.error ?? lowRes.error ?? todayRes.error;
  if (error || !summaryRes.data) {
    return (
      <>
        <PageHeader title="Home" />
        {notice}
        <Alert variant="destructive">
          <AlertDescription>Could not load this page: {error?.message ?? "no data"}</AlertDescription>
        </Alert>
      </>
    );
  }

  const summary = summaryRes.data as DashboardSummary;
  if (n(summary.active_students) + n(summary.inactive_students) === 0) {
    return (
      <>
        <PageHeader title="Welcome" description="Let's set up your academy." />
        {notice}
        <GetStarted isAdmin={isAdmin} isStaff={isStaff} />
      </>
    );
  }

  const debtors = topRes.data ?? [];
  const lowItems = lowRes.data ?? [];
  const todayPayments = todayRes.data ?? [];

  if (isAdmin) {
    return <AdminHome summary={summary} month={month} today={today} notice={notice} debtors={debtors} lowItems={lowItems} todayPayments={todayPayments} attendance={attendance} />;
  }
  if (isStaff) {
    return (
      <StaffHome
        summary={summary}
        month={month}
        today={today}
        firstName={session.profile.full_name.trim().split(/\s+/)[0] ?? ""}
        userId={session.userId}
        notice={notice}
        lowItems={lowItems}
        todayPayments={todayPayments}
        attendance={attendance}
      />
    );
  }
  return <ViewerHome summary={summary} month={month} notice={notice} debtors={debtors} attendance={attendance} />;
}
