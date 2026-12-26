import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron/auth";
import { notifyUnreadChats } from "@/lib/marketplace/chat-emails";

/** Every 15 minutes (GitHub "Chat emails" workflow): emails people about chat messages unread for 15+ minutes. */
export const dynamic = "force-dynamic";

async function run(request: NextRequest) {
  if (!(await cronAuthorised(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await notifyUnreadChats());
}

export const GET = run;
export const POST = run;
