import Link from "next/link";
import { FileSpreadsheetIcon } from "lucide-react";
import { MonthPicker } from "@/components/month-picker";
import { PageHeader } from "@/components/page-header";
import { currentSession, SESSION_LABEL } from "@/lib/attendance";
import type { DayCounts } from "@/lib/attendance-data";
import type { DashboardSummary } from "@/lib/database.types";
import { formatMoney, formatMonth } from "@/lib/format";
import { REPORTS } from "../reports/list";
import { attendanceNote, FeesCard, FeesNotCreated, Figure, n, OwesMost, receivedPercent, type Debtor } from "./parts";

/** View only: the numbers and the reports behind them. Nothing here changes anything. */
export function ViewerHome({
  summary: s,
  month,
  notice,
  debtors,
  attendance,
}: {
  summary: DashboardSummary;
  month: string;
  notice: React.ReactNode;
  debtors: Debtor[];
  attendance: DayCounts;
}) {
  const time = currentSession();
  const monthName = formatMonth(`${month}-01`);
  return (
    <>
      <PageHeader title="Academy numbers" description="You can open and download everything here. Only staff can change it." actions={<MonthPicker value={month} />} />
      {notice}
      {n(s.fee_records_count) === 0 ? <FeesNotCreated month={month} canCreate={false} /> : null}

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <Figure
          href={`/fees?month=${month}`}
          label={`Received, ${monthName}`}
          value={formatMoney(n(s.collected))}
          percent={receivedPercent(s)}
          note={`${receivedPercent(s)}% of ${formatMoney(n(s.expected))}`}
        />
        <Figure
          href="/reports?report=outstanding"
          label="Still due in total"
          value={formatMoney(n(s.total_arrears))}
          tone={n(s.total_arrears) > 0 ? "bad" : "good"}
          note={`${formatMoney(n(s.outstanding))} of it is for ${monthName}`}
        />
        <Figure
          href="/attendance"
          label={`${SESSION_LABEL[time]} session today`}
          value={`${attendance?.[time].present ?? 0} present`}
          note={attendance?.[time].present ? `${attendance[time].absent} absent, ${attendance[time].notMarked} not marked` : attendanceNote(attendance?.[time])}
        />
        <Figure
          href="/students"
          label="Active students"
          value={String(n(s.active_students))}
          note={(s.by_training_type ?? []).map((t) => `${n(t.count)} ${t.name}`).join(", ")}
        />
      </div>

      <h2 className="mt-8 mb-3 text-xl font-bold">Reports</h2>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {REPORTS.map((r) => (
          <li key={r.key}>
            <Link
              href={`/reports?report=${r.key}`}
              className="flex h-full items-start gap-4 rounded-xl border bg-card p-4 transition-colors outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <FileSpreadsheetIcon className="mt-0.5 size-6 shrink-0 text-primary" />
              <span>
                <span className="block text-base font-semibold">{r.label}</span>
                <span className="block text-sm text-muted-foreground">{r.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <FeesCard summary={s} month={month} className="xl:col-span-7" />
        <OwesMost students={debtors} className="xl:col-span-5" />
      </div>
    </>
  );
}
