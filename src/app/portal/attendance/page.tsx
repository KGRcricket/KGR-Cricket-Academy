import type { Metadata } from "next";
import { AttendanceCalendar, AttendanceMonths, AttendanceTotal } from "@/components/attendance-view";
import { MonthPicker } from "@/components/month-picker";
import { currentMonthKey, formatMonth, todayISO, toMonthStart } from "@/lib/format";
import { getPortalData } from "../data";
import { Panel, PortalTitle } from "../ui";

export const metadata: Metadata = { title: "My attendance" };

export default async function PortalAttendance({ searchParams }: PageProps<"/portal/attendance">) {
  const [{ attendance, student }, sp] = await Promise.all([getPortalData(), searchParams]);
  const month = typeof sp.month === "string" && toMonthStart(sp.month) ? sp.month.slice(0, 7) : currentMonthKey();
  const row = attendance.find((a) => a.month.startsWith(month));

  return (
    <>
      <PortalTitle title="My attendance" subtitle="The academy marks this at training." action={<MonthPicker value={month} />} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={formatMonth(`${month}-01`)}>
          <AttendanceCalendar month={month} marks={row?.marks ?? {}} today={todayISO()} session={student?.session ?? null} />
        </Panel>
        <div className="grid content-start gap-6">
          <Panel title={`Total for ${formatMonth(`${month}-01`)}`}>
            <AttendanceTotal present={row?.present ?? 0} absent={row?.absent ?? 0} />
          </Panel>
          <Panel title="Month by month">
            {attendance.length ? (
              <AttendanceMonths rows={attendance.slice(0, 12)} />
            ) : (
              <p className="text-base text-muted-foreground">Your attendance appears here after the academy marks it.</p>
            )}
          </Panel>
          <p className="text-base text-muted-foreground">Something wrong? Please tell the academy office.</p>
        </div>
      </div>
    </>
  );
}
