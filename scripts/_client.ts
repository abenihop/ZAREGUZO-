import { createClient } from "@supabase/supabase-js";
import type { Database } from "../types/database";

/** Service-role client for one-off scripts. Reads .env.local via `tsx --env-file`. */
export function scriptClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
    process.exit(1);
  }
  return createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
