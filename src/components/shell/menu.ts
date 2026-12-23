import {
  CalendarCheckIcon,
  BadgePercentIcon,
  FileSpreadsheetIcon,
  HistoryIcon,
  HomeIcon,
  IndianRupeeIcon,
  PackageIcon,
  ReceiptTextIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react";
import type { AppRole } from "@/lib/database.types";

export type MenuItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };
export type MenuGroup = { title?: string; items: MenuItem[] };

const home: MenuItem = { href: "/", label: "Home", icon: HomeIcon };
const students: MenuItem = { href: "/students", label: "Students", icon: UsersIcon };
const attendance: MenuItem = { href: "/attendance", label: "Attendance", icon: CalendarCheckIcon };
const fees: MenuItem = { href: "/fees", label: "Fees", icon: IndianRupeeIcon };
const receipts: MenuItem = { href: "/fees/payments", label: "Receipts", icon: ReceiptTextIcon };
const stock: MenuItem = { href: "/stock", label: "Stock", icon: PackageIcon };
const discounts: MenuItem = { href: "/discounts", label: "Discounts", icon: BadgePercentIcon };
const reports: MenuItem = { href: "/reports", label: "Reports", icon: FileSpreadsheetIcon };
const settings: MenuItem = { href: "/settings", label: "Settings", icon: SettingsIcon };
const activity: MenuItem = { href: "/audit", label: "Activity log", icon: HistoryIcon };

/** Each role's menu, in the order that suits their work. */
export const MENU: Record<Exclude<AppRole, "student">, MenuGroup[]> = {
  admin: [
    { items: [home] },
    { title: "Money", items: [fees, receipts, discounts, reports] },
    { title: "Academy", items: [attendance, students, stock] },
    { title: "Control", items: [settings, activity] },
  ],
  staff: [{ items: [home, attendance, students, fees, receipts, stock, discounts, reports] }],
  viewer: [{ items: [home, reports, attendance, students, fees, receipts, stock, discounts] }],
};

/** Phone bottom bar. "More" is added after these; staff also get a payment button in the middle. */
export const TABS: Record<Exclude<AppRole, "student">, MenuItem[]> = {
  admin: [home, attendance, fees, discounts],
  staff: [home, attendance, students],
  viewer: [home, attendance, fees, students],
};

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  const receiptPage = pathname.startsWith("/fees/payments") || pathname.startsWith("/fees/receipt");
  if (href === receipts.href) return receiptPage;
  if (href === fees.href && receiptPage) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
