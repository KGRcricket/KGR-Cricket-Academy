import type { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** A student's photo. Row-level security decides who gets it; anyone else sees "not found". */
export async function GET(_request: NextRequest, { params }: RouteContext<"/student-photo/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success || !(await getSession())) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data } = await supabase.from("student_photos").select("image").eq("student_id", id).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(Buffer.from(data.image, "base64")), {
    headers: {
      "Content-Type": "image/jpeg",
      // Only in this person's browser, and not for long: the office computer may be shared.
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
