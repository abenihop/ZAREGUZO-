import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron/auth";
import { runHousekeeping } from "@/lib/marketplace/housekeeping";

/**
 * Hourly housekeeping: closes past trips, cancels bookings unpaid after 24
 * hours, and sends payment and drop-off reminders. Called by the "Release
 * escrow" GitHub workflow every hour, and by Vercel Cron daily as a fallback.
 */
export const dynamic = "force-dynamic";

async function run(request: NextRequest) {
  if (!(await cronAuthorised(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await runHousekeeping());
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
