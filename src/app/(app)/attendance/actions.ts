"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { failure, friendlyDbError, success, type ActionState } from "@/lib/actions";
import { isDay, SESSION_LABEL, SESSIONS, type AttendanceStatus } from "@/lib/attendance";
import { assertRole } from "@/lib/auth";
import type { Session } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  day: z.string().refine(isDay),
  session: z.enum(SESSIONS),
  marks: z.array(z.object({ student_id: z.uuid(), status: z.enum(["present", "absent"]).nullable() })).min(1).max(2000),
});

/** Save the changed marks of one session. A null status clears the mark. */
export async function saveAttendance(
  day: string,
  session: Session,
  marks: { student_id: string; status: AttendanceStatus | null }[],
): Promise<ActionState> {
  try {
    await assertRole("staff");
  } catch (e) {
    return failure((e as Error).message);
  }
  const parsed = schema.safeParse({ day, session, marks });
  if (!parsed.success) return failure("Something is wrong with this list. Please open the page again.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_attendance", { p_day: parsed.data.day, p_session: parsed.data.session, p_marks: parsed.data.marks });
  if (error) return failure(friendlyDbError(error));
  revalidatePath("/", "layout");
  return success(`${SESSION_LABEL[parsed.data.session]} attendance saved.`);
}
