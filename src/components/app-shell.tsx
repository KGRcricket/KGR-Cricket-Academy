"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BadgePercentIcon,
  FileSpreadsheetIcon,
  HistoryIcon,
  IndianRupeeIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  PackageIcon,
  RugbyBallIcon,
  SettingsIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { RoleBadge } from "@/components/status-badge";
import type { AppRole } from "@/lib/database.types";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean };

const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/students", label: "Students", icon: UsersIcon },
  { href: "/fees", label: "Fees", icon: IndianRupeeIcon },
  { href: "/discounts", label: "Discounts", icon: BadgePercentIcon },
  { href: "/stock", label: "Stock", icon: PackageIcon },
  { href: "/reports", label: "Reports", icon: FileSpreadsheetIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon, adminOnly: true },
  { href: "/audit", label: "Audit log", icon: HistoryIcon, adminOnly: true },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ role, onNavigate }: { role: AppRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="grid gap-1">
      {NAV.filter((n) => !n.adminOnly || role === "admin").map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
              active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground hover:shadow-sm",
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function UserBox({ name, role, signOut }: { name: string; role: AppRole; signOut: () => Promise<void> }) {
  return (
    <div className="grid gap-2 border-t pt-4">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{name}</p>
          <RoleBadge role={role} />
        </div>
      </div>
      <div className="flex gap-1">
        <Link
          href="/account"
          className="flex flex-1 items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <UserCogIcon className="size-4" /> Account
        </Link>
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="sm" className="h-9 text-muted-foreground">
            <LogOutIcon /> Sign out
          </Button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({
  academyName,
  userName,
  role,
  signOut,
  children,
}: {
  academyName: string;
  userName: string;
  role: AppRole;
  signOut: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const brand = (
    <Link href="/" className="flex items-center gap-2 px-1 font-semibold">
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground ring-1 ring-primary/20">
        <RugbyBallIcon className="size-5" />
      </span>
      <span className="truncate">{academyName}</span>
    </Link>
  );

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr] print:block">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-sidebar p-4 shadow-sm md:flex print:hidden">
        {brand}
        <div className="flex-1 overflow-y-auto">
          <NavLinks role={role} />
        </div>
        <UserBox name={userName} role={role} signOut={signOut} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b bg-background/95 px-4 py-2 backdrop-blur md:hidden print:hidden">
        {brand}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="outline" size="icon" aria-label="Open menu" />}>
            <MenuIcon />
          </SheetTrigger>
          <SheetContent side="left" className="flex flex-col gap-6 p-4">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            {brand}
            <div className="flex-1 overflow-y-auto">
              <NavLinks role={role} onNavigate={() => setOpen(false)} />
            </div>
            <UserBox name={userName} role={role} signOut={signOut} />
          </SheetContent>
        </Sheet>
      </header>

      <main className="min-w-0 p-4 md:p-8 print:p-0">{children}</main>
    </div>
  );
}
