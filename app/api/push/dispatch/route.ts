import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron/auth";
import { dispatchPending, isDispatchAuthorised } from "@/lib/push/server";

/**
 * Called by the database (pg_net) the moment a notification is written, with
 * the secret it keeps in app_secrets. Sends everything waiting, not only the
 * one that triggered the call.
 */
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!(await isDispatchAuthorised(request.headers.get("x-push-secret"))) && !(await cronAuthorised(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await dispatchPending());
}
