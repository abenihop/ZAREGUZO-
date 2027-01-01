import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Uptime check for Sentry (or any monitor): 200 when the site and its
 * database answer, 503 when the database doesn't. Reveals nothing private.
 */
export async function GET() {
  const started = Date.now();
  let database = false;
  try {
    const { error } = await Promise.race([
      createAdminClient().from("hubs").select("id", { head: true, count: "exact" }).limit(1),
      new Promise<{ error: Error }>((resolve) => setTimeout(() => resolve({ error: new Error("timeout") }), 5000)),
    ]);
    database = !error;
  } catch {
    database = false;
  }
  return NextResponse.json(
    { status: database ? "ok" : "degraded", database: database ? "ok" : "unreachable", ms: Date.now() - started },
    { status: database ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
