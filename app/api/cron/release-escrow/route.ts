import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cronAuthorised as authorised } from "@/lib/cron/auth";
import { notifyReleasedPayments, releaseDuePayments } from "@/lib/payments/auto-release";

/**
 * Hourly escrow release. Called by:
 *  - the "Release escrow" GitHub workflow every hour, with a one-time token it
 *    writes to public.cron_tokens using the database URL it already holds;
 *  - Vercel Cron once a day as a fallback, with `Authorization: Bearer $CRON_SECRET`.
 */
export const dynamic = "force-dynamic";

async function run(request: NextRequest) {
  if (!(await authorised(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const released = await releaseDuePayments();
    const { notified } = await notifyReleasedPayments();
    // Tidy expired tokens.
    await createAdminClient().from("cron_tokens").delete().lt("expires_at", new Date().toISOString());
    return NextResponse.json({ released: released.length, notified });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
