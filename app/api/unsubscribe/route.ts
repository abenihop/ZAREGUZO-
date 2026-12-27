import { NextResponse } from "next/server";
import { applyUnsubscribe } from "@/lib/email/unsubscribe";

export const dynamic = "force-dynamic";

/**
 * One-click unsubscribe (RFC 8058): mail apps POST here from the
 * List-Unsubscribe header; the /unsubscribe page's button posts here too.
 */
export async function POST(request: Request) {
  const q = new URL(request.url).searchParams;
  const done = await applyUnsubscribe(q.get("u"), q.get("c"), q.get("s"));
  const fromPage = (request.headers.get("accept") ?? "").includes("text/html");
  if (fromPage) {
    const to = new URL("/unsubscribe", request.url);
    to.searchParams.set(done ? "done" : "error", done ?? "1");
    return NextResponse.redirect(to, 303);
  }
  return new NextResponse(null, { status: done ? 200 : 400 });
}
