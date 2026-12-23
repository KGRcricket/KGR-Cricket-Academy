import Link from "next/link";
import { MoonIcon, SunIcon } from "lucide-react";
import { SESSION_LABEL, SESSIONS } from "@/lib/attendance";
import type { Session } from "@/lib/database.types";
import { cn } from "@/lib/utils";

const ICON = { morning: SunIcon, evening: MoonIcon } as const;

function Switch({ label, options }: { label: string; options: { key: string; label: string; href: string; active: boolean; icon?: React.ReactNode }[] }) {
  return (
    <nav aria-label={label} className="flex gap-1 rounded-xl border bg-card p-1 max-sm:w-full">
      {options.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:flex-1 sm:px-5",
            t.active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          {t.icon}
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Morning or evening, and one day or the whole month. `type` is the register's training filter. */
export function AttendanceTabs({ active, day, month, session, type }: { active: "day" | "month"; day: string; month: string; session: Session; type?: number | null }) {
  const dayLink = (s: Session) => `/attendance?date=${day}&session=${s}`;
  const monthLink = (s: Session) => `/attendance/month?month=${month}&session=${s}${type ? `&type=${type}` : ""}`;
  return (
    <div className="mb-5 flex flex-wrap gap-3">
      <Switch
        label="Session"
        options={SESSIONS.map((s) => {
          const Icon = ICON[s];
          return { key: s, label: SESSION_LABEL[s], href: active === "day" ? dayLink(s) : monthLink(s), active: s === session, icon: <Icon aria-hidden="true" className="size-5" /> };
        })}
      />
      <Switch
        label="Attendance view"
        options={[
          { key: "day", label: "One day", href: dayLink(session), active: active === "day" },
          { key: "month", label: "Whole month", href: monthLink(session), active: active === "month" },
        ]}
      />
    </div>
  );
}
