import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { notifyReleasedPayments, releaseDuePayments } from "@/lib/payments/auto-release";

/**
 * Hourly escrow release. Called by:
 *  - the "Release escrow" GitHub workflow every hour, with a one-time token it
 *    writes to public.cron_tokens using the database URL it already holds;
 *  - Vercel Cron once a day as a fallback, with `Authorization: Bearer $CRON_SECRET`.
 */
export const dynamic = "force-dynamic";

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function authorised(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return false;
  const secret = serverEnv.cronSecret();
  if (secret && same(token, secret)) return true;
  if (!/^[0-9a-f]{64}$/.test(token)) return false;
  // One-time token: valid once, for a few minutes.
  const hash = createHash("sha256").update(token).digest("hex");
  const { data, error } = await createAdminClient()
    .from("cron_tokens")
    .delete()
    .eq("token_hash", hash)
    .gt("expires_at", new Date().toISOString())
    .select("token_hash");
  if (error) console.error("release-escrow: token check failed:", error.message);
  return Boolean(data?.length);
}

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
