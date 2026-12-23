"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EyeIcon, IndianRupeeIcon, LogOutIcon, SearchIcon } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/format";
import { ThemeSwitch } from "@/components/theme-switch";
import { cn } from "@/lib/utils";
import { FindStudentDialog } from "./find-student-dialog";
import { isActive, MENU, TABS } from "./menu";
import { CountBadge, PhoneBar, type ShellProps } from "./parts";

/**
 * Staff and view-only: a slim icon menu, with "find a student" always at the top.
 * Staff also get "Take payment" on every page; view-only logins see a "View only" label instead.
 */
export function DeskShell({ children, ...props }: ShellProps) {
  const { academyName, userName, role, waiting, signOut } = props;
  const pathname = usePathname();
  const isStaff = role === "staff";
  const groups = MENU[role];

  return (
    <div className="min-h-dvh [--shell-left:6.5rem] md:grid md:grid-cols-[var(--shell-left)_minmax(0,1fr)] print:block">
      <aside className="sticky top-0 hidden h-dvh flex-col items-stretch border-r bg-card md:flex print:hidden">
        <Link href="/" aria-label={`${academyName}, home`} className="grid h-20 shrink-0 place-items-center">
          <BrandMark className="h-14" />
        </Link>
        <nav aria-label="Main menu" className="grid content-start gap-1 overflow-y-auto px-2 pb-3">
          {groups.flatMap((g) => g.items).map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon className="size-6" />
                {item.label}
                <CountBadge count={waiting[item.href] ?? 0} label="waiting" className="absolute top-1 right-2" />
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b bg-card px-4 py-2 md:h-20 md:px-8 print:hidden">
          <Link href="/" className="flex min-w-0 flex-1 items-center gap-3 font-bold md:hidden">
            <BrandMark className="h-12" />
            <span className="truncate text-base">{academyName}</span>
          </Link>

          <FindStudentDialog
            canPay={isStaff}
            title="Find a student"
            trigger={
              <button
                type="button"
                className="flex h-11 shrink-0 items-center gap-3 rounded-lg border border-input bg-background px-3 text-base text-muted-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 md:w-full md:max-w-md md:shrink"
              >
                <SearchIcon className="size-5" />
                <span className="max-md:sr-only">Find a student</span>
              </button>
            }
          />
          {isStaff ? (
            <span className="hidden md:block">
              <FindStudentDialog
                canPay
                title="Take a payment"
                trigger={
                  <Button>
                    <IndianRupeeIcon /> Take payment
                  </Button>
                }
              />
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm font-semibold text-muted-foreground">
              <EyeIcon className="size-4" /> <span className="max-sm:sr-only">View only</span>
            </span>
          )}

          <div className="ml-auto hidden items-center gap-1 md:flex">
            <ThemeSwitch iconsOnly className="mr-2 max-xl:hidden" />
            <Link
              href="/account"
              className="flex min-h-11 items-center gap-3 rounded-lg px-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              title="My account"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground" aria-hidden="true">
                {initials(userName)}
              </span>
              <span className="hidden max-w-48 truncate text-base font-semibold lg:block">{userName}</span>
              <span className="sr-only">My account</span>
            </Link>
            <form action={signOut}>
              <Button type="submit" variant="ghost">
                <LogOutIcon /> Sign out
              </Button>
            </form>
          </div>
        </header>

        <main className="w-full max-w-[120rem] p-4 pb-28 md:p-8 print:p-0">{children}</main>
      </div>

      <PhoneBar
        tabs={TABS[role]}
        groups={groups}
        middle={
          isStaff ? (
            <FindStudentDialog
              canPay
              title="Take a payment"
              trigger={
                <button type="button" className="flex min-h-16 flex-col items-center justify-end gap-1 pb-2 text-xs font-semibold text-primary outline-none">
                  <span className="-mt-5 grid size-14 place-items-center rounded-full border-4 border-card bg-primary text-primary-foreground">
                    <IndianRupeeIcon className="size-6" />
                  </span>
                  Payment
                </button>
              }
            />
          ) : undefined
        }
        {...props}
      />
    </div>
  );
}
