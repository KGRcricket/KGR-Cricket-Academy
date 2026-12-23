"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { CheckCheckIcon, ChevronLeftIcon, ChevronRightIcon, Loader2Icon, SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { AttendanceBadge, AttendanceIcon } from "@/components/attendance-view";
import { StudentAvatar } from "@/components/student-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ATTENDANCE_LABEL, isDay, SESSION_LABEL, shiftDay, type AttendanceStatus } from "@/lib/attendance";
import type { Session } from "@/lib/database.types";
import { formatDayLong } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveAttendance } from "./actions";

type Mark = AttendanceStatus | null;
export type SheetStudent = { id: string; name: string; code: string; typeId: number; photo: string | null; status: Mark };

const leaveAnyway = () => window.confirm("Some attendance is not saved yet. Leave without saving?");

/** Asks before a link or a closed tab throws away marks that aren't saved. */
function useKeepUnsaved(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey || link.getAttribute("target") === "_blank") return;
      if (!leaveAnyway()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [unsaved]);
}

const SELECTED: Record<AttendanceStatus, string> = {
  present: "border-emerald-700 bg-emerald-700 text-white dark:text-navy",
  absent: "border-red-700 bg-red-700 text-white dark:text-navy",
};

export function DaySheet({
  day,
  session,
  today,
  canMark,
  types,
  students,
}: {
  day: string;
  session: Session;
  today: string;
  canMark: boolean;
  types: { id: number; name: string }[];
  students: SheetStudent[];
}) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, Mark>>({});
  const [query, setQuery] = useState("");
  const [typeId, setTypeId] = useState<number | null>(null);
  const [pending, start] = useTransition();

  const markOf = (s: SheetStudent) => (s.id in edits ? edits[s.id]! : s.status) as Mark;
  const changed = students.filter((s) => markOf(s) !== s.status);
  useKeepUnsaved(changed.length > 0);

  const q = query.trim().toLowerCase();
  const inGroup = typeId === null ? students : students.filter((s) => s.typeId === typeId);
  const shown = q ? inGroup.filter((s) => `${s.name} ${s.code}`.toLowerCase().includes(q)) : inGroup;
  const count = (status: Mark) => inGroup.filter((s) => markOf(s) === status).length;
  const notMarked = shown.filter((s) => markOf(s) === null);

  const open = (date: string) => {
    if (!isDay(date) || date > today || date === day) return;
    if (changed.length && !leaveAnyway()) return;
    router.push(`/attendance?date=${date}&session=${session}`);
  };

  function save() {
    start(async () => {
      try {
        const result = await saveAttendance(
          day,
          session,
          changed.map((s) => ({ student_id: s.id, status: markOf(s) })),
        );
        if (!result.ok) {
          toast.error(result.message);
          return;
        }
        toast.success(result.message);
        start(() => setEdits({})); // together with the refreshed list
      } catch {
        toast.error("Attendance was not saved. Check your internet and try again.");
      }
    });
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Day before" disabled={pending} onClick={() => open(shiftDay(day, -1))}>
            <ChevronLeftIcon />
          </Button>
          <Input type="date" value={day} max={today} disabled={pending} aria-label="Date" className="w-44" onChange={(e) => open(e.target.value)} />
          <Button variant="outline" size="icon" aria-label="Next day" disabled={pending || day >= today} onClick={() => open(shiftDay(day, 1))}>
            <ChevronRightIcon />
          </Button>
        </div>
        <p className="text-xl font-bold">{day === today ? `Today, ${formatDayLong(day)}` : `${formatDayLong(day)} ${day.slice(0, 4)}`}</p>
        {day !== today ? (
          <Button variant="outline" disabled={pending} onClick={() => open(today)}>
            Go to today
          </Button>
        ) : null}
      </div>

      <dl className="mb-5 grid grid-cols-3 gap-2 sm:gap-4">
        {(
          [
            ["Present", count("present"), "bg-emerald-50 text-emerald-800"],
            ["Absent", count("absent"), "bg-red-50 text-red-800"],
            ["Not marked", count(null), "border bg-card text-muted-foreground"],
          ] as const
        ).map(([label, value, tone]) => (
          <div key={label} className={cn("flex flex-col-reverse justify-end rounded-xl px-3 py-2 sm:px-4 sm:py-3", tone)}>
            <dt className="text-sm font-semibold whitespace-nowrap sm:text-base">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums sm:text-3xl">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or student ID" aria-label="Search students" className="pl-10" />
        </div>
        {types.length > 1 ? (
          <div role="group" aria-label="Training" className="flex flex-wrap gap-1">
            {[{ id: null, name: "All training" }, ...types].map((t) => (
              <Button key={t.id ?? "all"} variant={typeId === t.id ? "secondary" : "ghost"} aria-pressed={typeId === t.id} onClick={() => setTypeId(t.id)}>
                {t.name}
              </Button>
            ))}
          </div>
        ) : null}
        {canMark && notMarked.length ? (
          <Button
            variant="outline"
            className="sm:ml-auto"
            disabled={pending}
            onClick={() => setEdits((e) => ({ ...e, ...Object.fromEntries(notMarked.map((s) => [s.id, "present" as const])) }))}
          >
            <CheckCheckIcon /> {notMarked.length === shown.length ? "Mark all present" : "Mark the rest present"}
          </Button>
        ) : null}
      </div>

      {shown.length ? (
        <ul className="grid gap-3 xl:grid-cols-2 min-[110rem]:grid-cols-3">
          {shown.map((s) => {
            const mark = markOf(s);
            return (
              <li
                key={s.id}
                className={cn("flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 sm:px-4", mark !== s.status && "border-primary ring-1 ring-primary")}
              >
                <Link href={`/students/${s.id}`} className="group flex min-h-11 min-w-0 flex-1 basis-44 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  <StudentAvatar name={s.name} photo={s.photo} />
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-base leading-tight font-semibold group-hover:underline">{s.name}</span>
                    <span className="block text-sm text-muted-foreground">{s.code}</span>
                  </span>
                </Link>
                {canMark ? (
                  <div role="group" aria-label={`Attendance of ${s.name}`} className="grid grid-cols-2 gap-2 max-sm:w-full">
                    {(["present", "absent"] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={mark === status}
                        disabled={pending}
                        // Pressing the chosen one again clears the mark.
                        onClick={() => setEdits((e) => ({ ...e, [s.id]: mark === status ? null : status }))}
                        className={cn(
                          "flex min-h-12 min-w-26 items-center justify-center gap-2 rounded-lg border-2 px-3 text-base font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                          mark === status ? SELECTED[status] : "border-input/50 bg-card text-foreground hover:bg-muted",
                        )}
                      >
                        <AttendanceIcon status={status} />
                        {ATTENDANCE_LABEL[status]}
                      </button>
                    ))}
                  </div>
                ) : (
                  <AttendanceBadge status={mark} />
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl border bg-card p-6 text-center text-base text-muted-foreground">
          {students.length ? "No student matches." : `No students in the ${SESSION_LABEL[session].toLowerCase()} session on this day.`}
        </p>
      )}

      {changed.length ? (
        <div className="sticky bottom-24 z-30 mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-navy p-2 pl-4 sm:p-3 sm:pl-5 text-white shadow-lg motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 md:bottom-4">
          <p className="text-base font-semibold" aria-live="polite">
            {changed.length} not saved
          </p>
          <div className="flex gap-1 sm:gap-2">
            <Button variant="ghost" className="text-white hover:bg-white/15 hover:text-white" disabled={pending} onClick={() => setEdits({})}>
              Undo
            </Button>
            <Button size="lg" className="bg-white text-navy hover:bg-white/90" disabled={pending} onClick={save}>
              {pending ? <Loader2Icon className="animate-spin" /> : null}
              {pending ? "Saving…" : "Save attendance"}
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
