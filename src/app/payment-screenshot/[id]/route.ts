import type { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** A payment screenshot. Row-level security shows it to admin, staff and the student who sent it; anyone else sees "not found". */
export async function GET(_request: NextRequest, { params }: RouteContext<"/payment-screenshot/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success || !(await getSession())) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data } = await supabase.from("payment_proofs").select("image").eq("id", id).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(Buffer.from(data.image.replace(/^\\x/, ""), "hex")), {
    headers: {
      "Content-Type": "image/jpeg",
      // It can show bank details, so a shared computer must not keep it.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
