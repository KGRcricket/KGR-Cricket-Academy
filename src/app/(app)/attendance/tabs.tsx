import Link from "next/link";
import { cn } from "@/lib/utils";

/** Switches between one day and the whole month. */
export function AttendanceTabs({ active, day, month }: { active: "day" | "month"; day: string; month: string }) {
  const tabs = [
    { key: "day", label: "One day", href: `/attendance?date=${day}` },
    { key: "month", label: "Whole month", href: `/attendance/month?month=${month}` },
  ] as const;
  return (
    <nav aria-label="Attendance view" className="mb-5 inline-flex gap-1 rounded-xl border bg-card p-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center rounded-lg px-5 text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            active === t.key ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
