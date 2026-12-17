import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

/** Supabase client for Client Components (runs in the browser, uses the anon key + user session). */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
