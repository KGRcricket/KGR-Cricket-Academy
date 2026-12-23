"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { todayISO } from "@/lib/format";
import { getFinderStudents } from "./finder-actions";
import type { FinderStudent } from "./finder-data";
import { StudentFinder } from "./student-finder";

/** "Find a student" from any page. The list is loaded fresh each time it opens. */
export function FindStudentDialog({ canPay, trigger, title }: { canPay: boolean; trigger: React.ReactElement; title: string }) {
  const [open, setOpen] = useState(false);
  const [students, setStudents] = useState<FinderStudent[] | null>(null);
  const [failed, setFailed] = useState(false);

  async function load() {
    setFailed(false);
    try {
      setStudents(await getFinderStudents());
    } catch {
      setFailed(true);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setStudents(null);
          void load();
        }
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {canPay ? "Find the student, then press Take payment." : "Press a name to open the student."}
          </DialogDescription>
        </DialogHeader>
        {failed ? (
          <p className="py-6 text-base text-destructive" role="alert">
            Could not load the students. Close this window and try again.
          </p>
        ) : students ? (
          <StudentFinder students={students} today={todayISO()} canPay={canPay} limit={5} autoFocus onNavigate={() => setOpen(false)} onPaid={load} />
        ) : (
          <p className="py-6 text-base text-muted-foreground" role="status">
            Loading students…
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
