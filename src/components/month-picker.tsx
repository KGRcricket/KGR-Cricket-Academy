"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { shiftMonth } from "@/lib/format";

/** Month selector bound to the ?month=YYYY-MM search param. */
export function MonthPicker({ value, param = "month" }: { value: string; param?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function go(month: string) {
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set(param, month);
    params.delete("denied"); // one-time notice, don't carry it along
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon-sm" onClick={() => go(shiftMonth(value, -1))} aria-label="Previous month">
        <ChevronLeftIcon />
      </Button>
      <Input type="month" value={value} onChange={(e) => go(e.target.value)} className="h-8 w-40" aria-label="Month" />
      <Button variant="outline" size="icon-sm" onClick={() => go(shiftMonth(value, 1))} aria-label="Next month">
        <ChevronRightIcon />
      </Button>
    </div>
  );
}
