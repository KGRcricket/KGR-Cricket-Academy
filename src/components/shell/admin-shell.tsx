"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOutIcon, SearchIcon, UserCogIcon } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeSwitch } from "@/components/theme-switch";
import { cn } from "@/lib/utils";
import { FindStudentDialog } from "./find-student-dialog";
import { isActive, MENU, TABS } from "./menu";
import { CountBadge, PhoneBar, type ShellProps } from "./parts";

const row =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-base font-medium transition-colors outline-none short:min-h-9 focus-visible:ring-3 focus-visible:ring-white/60";

/** Admin: the whole academy in one dark side menu, grouped by what is being managed. */
export function AdminShell({ children, ...props }: ShellProps) {
  const { academyName, userName, waiting, signOut } = props;
  const pathname = usePathname();

  return (
    <div className="min-h-dvh [--shell-left:16.5rem] md:grid md:grid-cols-[var(--shell-left)_minmax(0,1fr)] print:block">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-navy p-4 text-white short:py-3 md:flex print:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <BrandMark className="h-14" />
          <span className="min-w-0">
            <span className="line-clamp-2 text-base leading-tight font-bold">{academyName}</span>
            <span className="block text-sm text-white/75">Admin</span>
          </span>
        </Link>

        <FindStudentDialog
          canPay
          title="Find a student"
          trigger={
            <button type="button" className={cn(row, "mt-5 short:mt-3 bg-white/10 text-white/85 hover:bg-white/15 hover:text-white")}>
              <SearchIcon className="size-5" /> Find a student
            </button>
          }
        />

        <nav aria-label="Main menu" className="-mx-1 mt-3 flex-1 short:mt-2 overflow-y-auto px-1 pb-3">
          {MENU.admin.map((group, i) => (
            <div key={group.title ?? i} className="grid gap-0.5">
              {group.title ? <p className="mt-4 mb-1 px-3 short:mt-1.5 short:mb-0 text-sm text-white/65">{group.title}</p> : null}
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(row, active ? "bg-white text-navy" : "text-white/90 hover:bg-white/10 hover:text-white")}
                  >
                    <item.icon className="size-5" />
                    {item.label}
                    <CountBadge count={waiting[item.href] ?? 0} label="waiting for approval" className="ml-auto" />
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="grid gap-0.5 border-t border-white/20 pt-3 short:flex short:pt-2">
          {/* On a short screen the menu needs the room; the switch is also on "My account". */}
          <ThemeSwitch iconsOnly className="mb-1 short:hidden" />
          <Link
            href="/account"
            title={`My account: ${userName}`}
            aria-current={pathname === "/account" ? "page" : undefined}
            className={cn(row, "min-w-0", pathname === "/account" ? "bg-white text-navy" : "text-white/90 hover:bg-white/10 hover:text-white")}
          >
            <UserCogIcon className="size-5 shrink-0" />
            <span className="truncate short:hidden">{userName}</span>
            <span className="hidden short:inline">Account</span>
          </Link>
          <form action={signOut} className="short:shrink-0">
            <button type="submit" className={cn(row, "whitespace-nowrap text-white/90 hover:bg-white/10 hover:text-white")}>
              <LogOutIcon className="size-5" /> Sign out
            </button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-navy px-4 py-2 text-white md:hidden print:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-3 font-bold">
          <BrandMark className="h-12" />
          <span className="min-w-0">
            <span className="block truncate text-base leading-tight">{academyName}</span>
            <span className="block text-sm font-medium text-white/75">Admin</span>
          </span>
        </Link>
        <FindStudentDialog
          canPay
          title="Find a student"
          trigger={
            <button type="button" aria-label="Find a student" className="grid size-11 shrink-0 place-items-center rounded-lg bg-white/10 hover:bg-white/15">
              <SearchIcon className="size-5" />
            </button>
          }
        />
      </header>

      <main className="w-full max-w-[120rem] min-w-0 p-4 pb-28 md:p-8 print:p-0">{children}</main>
      <PhoneBar tabs={TABS.admin} groups={MENU.admin} {...props} />
    </div>
  );
}
