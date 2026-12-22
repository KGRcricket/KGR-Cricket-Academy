import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { supabaseUrl } from "./env";

/**
 * Privileged client (bypasses RLS). Only used after the caller has been
 * verified as an admin — e.g. to create staff logins without sending email.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !secret) {
    throw new Error("SUPABASE_SECRET_KEY is not set; it is required to manage users.");
  }
  return createClient<Database>(supabaseUrl, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
