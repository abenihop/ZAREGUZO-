import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { publicEnv, serverEnv } from "@/lib/env";

/**
 * Service-role client. BYPASSES Row Level Security.
 * Server-only: use for Auth admin operations (ban, email change, reset links),
 * email logging and scheduled jobs — never for data a user asked to read.
 * Business invariants (escrow release, delivered status) are still enforced
 * by database triggers even for this client.
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv.supabaseUrl(), serverEnv.serviceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
