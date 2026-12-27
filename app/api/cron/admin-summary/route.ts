import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron/auth";
import { sendAdminDailySummary } from "@/lib/admin/daily-summary";

/** Daily (Vercel cron, 06:07 UTC): the admin summary email. */
export const dynamic = "force-dynamic";

async function run(request: NextRequest) {
  if (!(await cronAuthorised(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await sendAdminDailySummary());
}

export const GET = run;
export const POST = run;
