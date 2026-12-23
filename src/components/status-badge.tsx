import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DiscountStatus, FeeStatus, StudentStatus } from "@/lib/database.types";

const tone = {
  green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  red: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  gray: "bg-muted text-muted-foreground",
  blue: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
} as const;

function Pill({ color, children, className }: { color: keyof typeof tone; children: React.ReactNode; className?: string }) {
  return <Badge className={cn("border-transparent font-medium", tone[color], className)}>{children}</Badge>;
}

export function FeeStatusBadge({ status }: { status: FeeStatus }) {
  const map: Record<FeeStatus, [keyof typeof tone, string]> = {
    paid: ["green", "Paid"],
    partial: ["amber", "Part paid"],
    unpaid: ["red", "Not paid"],
    void: ["gray", "Cancelled"],
  };
  const [color, label] = map[status];
  return <Pill color={color}>{label}</Pill>;
}

export function DiscountStatusBadge({ status }: { status: DiscountStatus }) {
  const map: Record<DiscountStatus, [keyof typeof tone, string]> = {
    pending: ["amber", "Waiting"],
    approved: ["green", "Approved"],
    rejected: ["red", "Rejected"],
    cancelled: ["gray", "Cancelled"],
  };
  const [color, label] = map[status];
  return <Pill color={color}>{label}</Pill>;
}

export function StudentStatusBadge({ status }: { status: StudentStatus }) {
  return status === "active" ? <Pill color="green">Active</Pill> : <Pill color="gray">Inactive</Pill>;
}

export function LowStockBadge({ low }: { low: boolean }) {
  return low ? <Pill color="red">Low stock</Pill> : <Pill color="green">Enough</Pill>;
}

export function RoleBadge({ role }: { role: "admin" | "staff" | "viewer" | "student" }) {
  const map = {
    admin: ["blue", "Admin"],
    staff: ["green", "Staff"],
    viewer: ["gray", "View only"],
    student: ["amber", "Student"],
  } as const;
  return <Pill color={map[role][0]}>{map[role][1]}</Pill>;
}

export function VoidedBadge() {
  return <Pill color="gray">Cancelled</Pill>;
}
