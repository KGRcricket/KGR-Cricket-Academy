"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheckIcon, HomeIcon, IndianRupeeIcon, LogOutIcon, ReceiptTextIcon, ShirtIcon, UserRoundIcon } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { StudentAvatar } from "@/components/student-avatar";
import { ThemeSwitch } from "@/components/theme-switch";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/portal", label: "Home", icon: HomeIcon },
  { href: "/portal/attendance", label: "Attendance", icon: CalendarCheckIcon },
  { href: "/portal/fees", label: "My fees", icon: IndianRupeeIcon },
  { href: "/portal/payments", label: "Receipts", icon: ReceiptTextIcon },
  { href: "/portal/kit", label: "Kit", icon: ShirtIcon },
  { href: "/portal/profile", label: "Profile", icon: UserRoundIcon },
] as const;

// A phone fits five. Kit is on the home and profile pages.
const PHONE_NAV = NAV.filter((item) => item.href !== "/portal/kit");

function isActive(pathname: string, href: string) {
  if (href === "/portal") return pathname === "/portal";
  if (href === "/portal/payments") return pathname.startsWith("/portal/payments") || pathname.startsWith("/portal/receipt");
  if (href === "/portal/profile") return pathname.startsWith("/portal/profile") || pathname.startsWith("/portal/account");
  return pathname.startsWith(href);
}

/** Students and parents: a simple site with its menu along the top (computer) or bottom (phone). */
export function PortalShell({
  academyName,
  studentName,
  photo,
  dueCount,
  signOut,
  children,
}: {
  academyName: string;
  studentName: string;
  photo: string | null;
  dueCount: number;
  signOut: () => Promise<void>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const side = "px-4 md:px-[clamp(2rem,5vw,6rem)]";

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 bg-[var(--portal-bar)] text-white print:hidden">
        <div className={cn("mx-auto flex max-w-[120rem] items-center gap-4 py-2 md:h-20 md:py-0", side)}>
          <Link href="/portal" className="flex min-w-0 flex-1 items-center gap-3 md:max-xl:flex-none xl:flex-initial">
            <BrandMark className="h-12" />
            <span className="truncate text-base font-bold md:max-xl:hidden">{academyName}</span>
          </Link>

          <nav className="mx-auto hidden h-full shrink-0 items-stretch md:flex lg:gap-1" aria-label="Student menu">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 border-y-4 border-transparent px-2 text-base font-semibold whitespace-nowrap lg:px-3 2xl:px-4 transition-colors outline-none focus-visible:bg-white/15",
                    active ? "border-b-gold text-white" : "text-white/85 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {item.label}
                  {item.href === "/portal/fees" && dueCount > 0 ? (
                    <span className="rounded-full bg-gold px-2 text-sm font-bold text-gold-foreground">{dueCount} due</span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/portal/profile"
            aria-label="My profile"
            className="shrink-0 rounded-full md:hidden"
          >
            <StudentAvatar name={studentName} photo={photo} className="bg-white text-navy ring-2 ring-white" />
          </Link>
          <ThemeSwitch iconsOnly className="hidden shrink-0 2xl:grid" />
          <form action={signOut} className="hidden shrink-0 md:block">
            <button type="submit" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-base font-semibold text-white/90 hover:bg-white/10 hover:text-white">
              <LogOutIcon className="size-5" /> Sign out
            </button>
          </form>
        </div>
      </header>

      <main className={cn("mx-auto w-full max-w-[120rem] pt-5 pb-28 md:py-10 print:p-0", side)}>{children}</main>

      <nav
        aria-label="Student menu"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        <ul className="grid grid-cols-5">
          {PHONE_NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold max-[22.5rem]:tracking-tighter",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-accent")}>
                    <item.icon className="size-5" />
                  </span>
                  {item.label}
                  {item.href === "/portal/fees" && dueCount > 0 ? (
                    <span className="absolute top-2 right-[calc(50%-1.4rem)] size-3 rounded-full bg-[var(--portal-ball)] ring-2 ring-card">
                      <span className="sr-only">{dueCount} due</span>
                    </span>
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
