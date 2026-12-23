"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SearchIcon } from "lucide-react";
import { RecordPaymentDialog } from "@/app/(app)/fees/fee-dialogs";
import { StudentAvatar } from "@/components/student-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney, formatMonth } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FinderStudent } from "./finder-data";

const digits = (v: string) => v.replace(/\D/g, "");

function matches(s: FinderStudent, query: string) {
  const q = query.toLowerCase();
  if (`${s.name} ${s.code} ${s.guardian}`.toLowerCase().includes(q)) return true;
  const n = digits(query);
  return n.length >= 3 && digits(s.phone).includes(n);
}

/**
 * Type a name, ID or phone number; the student appears with what they owe and a payment button.
 * Before anything is typed it lists the students who owe the most.
 */
export function StudentFinder({
  students,
  today,
  canPay,
  limit = 6,
  autoFocus,
  onNavigate,
  onPaid,
}: {
  students: FinderStudent[];
  today: string;
  canPay: boolean;
  limit?: number;
  autoFocus?: boolean;
  onNavigate?: () => void;
  onPaid?: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim();
  const found = useMemo(
    () => (q ? students.filter((s) => matches(s, q)) : students.filter((s) => s.due > 0).sort((a, b) => b.due - a.due)),
    [students, q],
  );
  const shown = found.slice(0, limit);

  return (
    <div className="@container/finder grid gap-4">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name, student ID or phone"
          aria-label="Find a student"
          autoComplete="off"
          autoFocus={autoFocus}
          className="h-14 rounded-xl pl-13 text-lg"
        />
      </div>

      <div>
        <p className="mb-1 text-sm font-semibold text-muted-foreground" aria-live="polite">
          {q ? `${found.length} found` : found.length ? "Still to pay, highest first" : ""}
        </p>
        {shown.length ? (
          <ul className="divide-y">
            {shown.map((s) => {
              const next = s.fees[0];
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <Link
                    href={`/students/${s.id}`}
                    onClick={onNavigate}
                    className="group flex min-h-11 min-w-0 flex-1 basis-full @lg/finder:basis-52 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <StudentAvatar name={s.name} photo={s.photo} />
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-base leading-tight font-semibold group-hover:underline">{s.name}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {s.code} · {s.guardian}
                      </span>
                    </span>
                  </Link>
                  <span className={cn("text-left @xs/finder:ml-14 @lg/finder:ml-0 @lg/finder:text-right", canPay && next && "@max-lg/finder:mr-auto")}>
                    {s.due > 0 ? (
                      <>
                        <span className="block text-base font-bold text-red-700 tabular-nums">{formatMoney(s.due)}</span>
                        <span className="block text-sm text-muted-foreground">
                          {s.fees.length > 1 ? `${s.fees.length} months due` : next ? formatMonth(next.fee_month) : "due"}
                        </span>
                      </>
                    ) : (
                      <span className="text-base font-semibold text-emerald-700">All paid</span>
                    )}
                  </span>
                  {canPay && next ? (
                    <RecordPaymentDialog
                      fee={{ ...next, student_name: s.name }}
                      today={today}
                      trigger={<Button variant="secondary">Take payment</Button>}
                      onPaid={onPaid}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-4 text-base">{q ? `No student matches "${q}". Check the spelling, or try the phone number.` : "Everyone is paid up."}</p>
        )}
        {found.length > shown.length ? (
          <p className="border-t pt-3 text-sm text-muted-foreground">
            {q ? `${found.length - shown.length} more. Type a little more to narrow it down.` : `And ${found.length - shown.length} more.`}
          </p>
        ) : null}
      </div>
    </div>
  );
}
