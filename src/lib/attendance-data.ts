import "server-only";
import { createClient } from "@/lib/supabase/server";

/** How many students are marked present and absent on a day; null if attendance can't be loaded. */
export async function loadDayCounts(day: string): Promise<{ present: number; absent: number } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("attendance").select("status").eq("day", day);
  if (error) {
    console.error("Could not load attendance:", error.message);
    return null;
  }
  const present = data.filter((a) => a.status === "present").length;
  return { present, absent: data.length - present };
}
