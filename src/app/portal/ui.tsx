import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import type { FeeStatus } from "@/lib/database.types";
import { cn } from "@/lib/utils";

/** Page title used across the portal. */
export function PortalTitle({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Rounded white panel. */
export function Panel({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border bg-card p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] md:p-5", className)}>
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const STATUS: Record<FeeStatus, { label: string; className: string }> = {
  paid: { label: "Paid", className: "bg-emerald-100 text-emerald-800" },
  partial: { label: "Part paid", className: "bg-amber-100 text-amber-800" },
  unpaid: { label: "Due", className: "bg-red-100 text-red-700" },
  void: { label: "Cancelled", className: "bg-muted text-muted-foreground" },
};

export function StatusPill({ status }: { status: FeeStatus }) {
  const s = STATUS[status];
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", s.className)}>{s.label}</span>;
}

/** Paid-vs-payable bar. */
export function ProgressBar({ value, max, className, tone = "primary" }: { value: number; max: number; className?: string; tone?: "primary" | "light" }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 100;
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full", tone === "light" ? "bg-white/25" : "bg-muted", className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${pct}% paid`}
    >
      <div className={cn("h-full rounded-full", tone === "light" ? "bg-white" : "bg-primary")} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Tappable row linking to another page. */
export function LinkRow({ href, icon, title, subtitle, end }: { href: string; icon: React.ReactNode; title: React.ReactNode; subtitle?: React.ReactNode; end?: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground [&_svg]:size-5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        {subtitle ? <span className="block truncate text-xs text-muted-foreground">{subtitle}</span> : null}
      </span>
      {end ? <span className="shrink-0 text-sm font-semibold tabular-nums">{end}</span> : null}
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

export function EmptyState({ icon, title, text }: { icon: React.ReactNode; title: string; text?: string }) {
  return (
    <div className="grid place-items-center gap-2 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground [&_svg]:size-7">{icon}</span>
      <p className="font-medium">{title}</p>
      {text ? <p className="max-w-xs text-sm text-muted-foreground">{text}</p> : null}
    </div>
  );
}
