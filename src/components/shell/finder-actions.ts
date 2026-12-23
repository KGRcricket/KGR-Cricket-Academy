"use server";

import { assertRole } from "@/lib/auth";
import { loadFinderStudents, type FinderStudent } from "./finder-data";

/** For the "Find a student" window, loaded when it opens. */
export async function getFinderStudents(): Promise<FinderStudent[]> {
  await assertRole("viewer");
  return loadFinderStudents();
}
