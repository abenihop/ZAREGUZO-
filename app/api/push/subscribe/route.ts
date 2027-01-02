import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureDispatchConfig } from "@/lib/push/server";

export const dynamic = "force-dynamic";

const Body = z.object({
  endpoint: z.string().url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
  device: z.string().max(120).optional(),
});

/** Saves this phone for the signed-in member. A phone belongs to whoever signed in on it last. */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user?.profile || user.profile.account_status !== "active") return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { endpoint, keys, device } = parsed.data;
  const admin = createAdminClient();
  // A member can have a few phones and browsers; keep the 10 most recent.
  const { data: mine } = await admin.from("push_subscriptions").select("id, endpoint").eq("user_id", user.id).order("created_at", { ascending: false });
  const stale = (mine ?? []).filter((s) => s.endpoint !== endpoint).slice(9).map((s) => s.id);
  if (stale.length) await admin.from("push_subscriptions").delete().in("id", stale);
  const { error } = await admin.from("push_subscriptions").upsert(
    { user_id: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth, device: device ?? null, failures: 0 },
    { onConflict: "endpoint" },
  );
  if (error) {
    console.error("[push] subscribe failed", error.message);
    return NextResponse.json({ error: "generic" }, { status: 500 });
  }
  await ensureDispatchConfig();
  return NextResponse.json({ ok: true });
}
