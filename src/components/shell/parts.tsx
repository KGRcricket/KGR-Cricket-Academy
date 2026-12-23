"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogOutIcon, MenuIcon, UserCogIcon } from "lucide-react";
import { ThemeSwitch } from "@/components/theme-switch";
import { RoleBadge } from "@/components/status-badge";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { AppRole } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { isActive, type MenuGroup, type MenuItem } from "./menu";

export type ShellProps = {
  academyName: string;
  userName: string;
  role: Exclude<AppRole, "student">;
  /** Things waiting for someone, by menu address: discount requests, payment screenshots. */
  waiting: Record<string, number>;
  signOut: () => Promise<void>;
  children: React.ReactNode;
};

/** Small number beside a menu item, read out with a label. */
export function CountBadge({ count, label, className }: { count: number; label: string; className?: string }) {
  if (!count) return null;
  return (
    <span className={cn("grid h-6 min-w-6 place-items-center rounded-full bg-gold px-1.5 text-xs font-bold text-gold-foreground tabular-nums", className)}>
      {count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

const rowClass = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-base font-medium transition-colors";

/** The full menu on a phone, opened from "More". */
function PhoneMenu({ groups, userName, role, waiting, signOut, close }: { groups: MenuGroup[]; close: () => void } & Omit<ShellProps, "children" | "academyName">) {
  const pathname = usePathname();
  return (
    <>
      <nav aria-label="Main menu" className="grid flex-1 content-start gap-1 overflow-y-auto">
        {groups.map((group, i) => (
          <div key={group.title ?? i} className="grid gap-1">
            {group.title ? <p className="mt-3 px-3 text-sm text-muted-foreground">{group.title}</p> : null}
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={close}
                  aria-current={active ? "page" : undefined}
                  className={cn(rowClass, active ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                >
                  <item.icon className="size-5" />
                  {item.label}
                  <CountBadge count={waiting[item.href] ?? 0} label="waiting" className="ml-auto" />
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="grid gap-1 border-t pt-4">
        <div className="mb-1 flex items-center justify-between gap-2 px-3">
          <p className="min-w-0 truncate font-semibold">{userName}</p>
          <RoleBadge role={role} />
        </div>
        <ThemeSwitch className="mb-1" />
        <Link href="/account" onClick={close} className={cn(rowClass, "hover:bg-muted")}>
          <UserCogIcon className="size-5" /> My account
        </Link>
        <form action={signOut}>
          <button type="submit" className={cn(rowClass, "hover:bg-muted")}>
            <LogOutIcon className="size-5" /> Sign out
          </button>
        </form>
      </div>
    </>
  );
}

export function tabClass(active: boolean) {
  return cn(
    "relative flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs font-semibold outline-none max-[22.5rem]:tracking-tighter focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50",
    active ? "text-primary shadow-[inset_0_3px_0_var(--primary)]" : "text-muted-foreground",
  );
}

/** Phone bottom bar: the role's everyday pages, an optional button in the middle, and "More". */
export function PhoneBar({ tabs, groups, middle, ...rest }: { tabs: MenuItem[]; groups: MenuGroup[]; middle?: React.ReactNode } & Omit<ShellProps, "children" | "academyName">) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // What waits on a page that is only under "More". Only an admin can decide a discount.
  const hidden = Object.entries(rest.waiting).reduce(
    (sum, [href, count]) => (tabs.some((t) => t.href === href) || (href === "/discounts" && rest.role !== "admin") ? sum : sum + count),
    0,
  );
  const moreActive = !tabs.some((t) => isActive(pathname, t.href));
  const tab = (item: MenuItem) => {
    const active = isActive(pathname, item.href);
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
        <item.icon className="size-6" />
        {item.label}
        <CountBadge count={rest.waiting[item.href] ?? 0} label="waiting" className="absolute top-1 left-[calc(50%+0.4rem)]" />
      </Link>
    );
  };

  return (
    <nav
      aria-label="Quick menu"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
    >
      {middle ? (
        <>
          {tabs.slice(0, 2).map(tab)}
          {middle}
          {tabs.slice(2).map(tab)}
        </>
      ) : (
        tabs.map(tab)
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger render={<button type="button" className={tabClass(moreActive)} />}>
          <MenuIcon className="size-6" />
          More
          <CountBadge count={hidden} label="waiting" className="absolute top-1 left-[calc(50%+0.4rem)]" />
        </SheetTrigger>
        <SheetContent side="right" className="flex flex-col gap-4 p-4">
          <SheetTitle className="flex min-h-10 items-center text-lg font-bold">Menu</SheetTitle>
          <PhoneMenu groups={groups} close={() => setOpen(false)} {...rest} />
        </SheetContent>
      </Sheet>
    </nav>
  );
}
