import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron/auth";
import { notifyUnreadChats } from "@/lib/marketplace/chat-emails";
import { dispatchPending } from "@/lib/push/server";

/** Every 15 minutes (GitHub "Chat emails" workflow): emails people about chat messages unread for 15+ minutes. */
export const dynamic = "force-dynamic";

async function run(request: NextRequest) {
  if (!(await cronAuthorised(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // Safety net: phone alerts the database couldn't hand over straight away.
  const push = await dispatchPending().catch(() => ({ notifications: 0, sent: 0 }));
  return NextResponse.json({ ...(await notifyUnreadChats()), push });
}

export const GET = run;
export const POST = run;
