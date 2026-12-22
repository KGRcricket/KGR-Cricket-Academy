"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeIcon, IndianRupeeIcon, LogOutIcon, ReceiptTextIcon, RugbyBallIcon, ShirtIcon, UserRoundIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/portal", label: "Home", icon: HomeIcon },
  { href: "/portal/fees", label: "My fees", icon: IndianRupeeIcon },
  { href: "/portal/payments", label: "Receipts", icon: ReceiptTextIcon },
  { href: "/portal/kit", label: "Kit", icon: ShirtIcon },
  { href: "/portal/profile", label: "Profile", icon: UserRoundIcon },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/portal") return pathname === "/portal";
  if (href === "/portal/payments") return pathname.startsWith("/portal/payments") || pathname.startsWith("/portal/receipt");
  if (href === "/portal/profile") return pathname.startsWith("/portal/profile") || pathname.startsWith("/portal/account");
  return pathname.startsWith(href);
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("") || "S"
  );
}

export function PortalShell({
  academyName,
  studentName,
  studentCode,
  dueCount,
  signOut,
  children,
}: {
  academyName: string;
  studentName: string;
  studentCode: string;
  dueCount: number;
  signOut: () => Promise<void>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="portal-theme min-h-dvh bg-background text-foreground md:grid md:grid-cols-[17rem_1fr] print:block">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-[linear-gradient(170deg,var(--portal-pitch),var(--portal-pitch-2))] p-5 text-white md:flex print:hidden">
        <Link href="/portal" className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-white/15 text-xl ring-1 ring-white/20">
            <RugbyBallIcon className="size-6" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{academyName}</span>
            <span className="block text-xs text-white/70">Student portal</span>
          </span>
        </Link>

        <div className="mt-8 flex items-center gap-3 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-sm font-bold text-[var(--portal-pitch)]">
            {initials(studentName)}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium">{studentName}</span>
            <span className="block font-mono text-xs text-white/70">{studentCode}</span>
          </span>
        </div>

        <nav className="mt-6 grid gap-1" aria-label="Student menu">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-white text-[var(--portal-pitch)] shadow-sm" : "text-white/80 hover:bg-white/10 hover:text-white",
                )}
              >
                <item.icon className="size-[18px]" />
                {item.label}
                {item.href === "/portal/fees" && dueCount > 0 ? (
                  <span className="ml-auto rounded-full bg-[var(--portal-ball)] px-2 py-0.5 text-[11px] font-semibold text-white">
                    {dueCount} due
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <form action={signOut} className="mt-auto">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
          >
            <LogOutIcon className="size-[18px]" /> Sign out
          </button>
        </form>
      </aside>

      {/* ---------- Mobile top bar ---------- */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-[linear-gradient(120deg,var(--portal-pitch),var(--portal-pitch-2))] px-4 py-3 text-white md:hidden print:hidden">
        <Link href="/portal" className="flex min-w-0 items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/15">
            <RugbyBallIcon className="size-5" />
          </span>
          <span className="truncate text-sm font-semibold">{academyName}</span>
        </Link>
        <Link
          href="/portal/profile"
          aria-label="My profile"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-[var(--portal-pitch)]"
        >
          {initials(studentName)}
        </Link>
      </header>

      <main className="mx-auto w-full max-w-5xl min-w-0 px-4 pt-5 pb-28 md:px-10 md:py-10 print:p-0">{children}</main>

      {/* ---------- Mobile bottom tab bar ---------- */}
      <nav
        aria-label="Student menu"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex flex-col items-center gap-1 px-1 pt-2.5 pb-2 text-[11px] font-medium",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-accent")}>
                    <item.icon className="size-5" />
                  </span>
                  {item.label}
                  {item.href === "/portal/fees" && dueCount > 0 ? (
                    <span className="absolute top-1.5 right-[calc(50%-1.4rem)] size-2.5 rounded-full bg-[var(--portal-ball)] ring-2 ring-background" />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
