import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { SITE } from "@/lib/site";
import { createTranslator } from "@/lib/i18n/translate";
import { getMessages } from "@/lib/i18n/dictionaries";
import { notificationText } from "@/lib/notifications/text";
import type { PendingPushRow, PushSubscriptionRow } from "@/types/database";

export type PushPayload = { title: string; body: string; url: string; tag?: string };

let vapidCache: { publicKey: string; privateKey: string } | null = null;

async function readSecret(key: string) {
  const { data } = await createAdminClient().from("app_secrets").select("value").eq("key", key).maybeSingle();
  return data?.value ?? null;
}

/** Saves a value only if none exists yet, and returns whichever value won. */
async function secretOnce(key: string, make: () => string) {
  const existing = await readSecret(key);
  if (existing) return existing;
  await createAdminClient().from("app_secrets").upsert({ key, value: make() }, { onConflict: "key", ignoreDuplicates: true });
  return (await readSecret(key))!;
}

/**
 * The key pair that signs every notification. Made on first use and kept in
 * the database, so there's nothing to set up in Vercel. If it ever changed,
 * members would simply need to turn notifications on again.
 */
export async function vapidKeys() {
  if (vapidCache) return vapidCache;
  let pub = await readSecret("vapid_public");
  let priv = await readSecret("vapid_private");
  if (!pub || !priv) {
    const k = generateVAPIDKeys();
    const admin = createAdminClient();
    await admin.from("app_secrets").upsert(
      [{ key: "vapid_public", value: k.publicKey }, { key: "vapid_private", value: k.privateKey }],
      { onConflict: "key", ignoreDuplicates: true },
    );
    pub = await readSecret("vapid_public");
    priv = await readSecret("vapid_private");
  }
  vapidCache = { publicKey: pub!, privateKey: priv! };
  return vapidCache;
}

/** Tells the database where to ping when a notification is written (done when a member turns notifications on). */
export async function ensureDispatchConfig() {
  const url = `${publicEnv.appUrl()}/api/push/dispatch`;
  const admin = createAdminClient();
  await secretOnce("push_dispatch_secret", () => randomBytes(32).toString("hex"));
  const current = await readSecret("push_dispatch_url");
  if (current !== url) await admin.from("app_secrets").upsert({ key: "push_dispatch_url", value: url }, { onConflict: "key" });
}

export async function isDispatchAuthorised(header: string | null) {
  if (!header) return false;
  const secret = await readSecret("push_dispatch_secret");
  if (!secret) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Sends one notification to one phone. Phones that were switched off are forgotten. */
async function sendOne(sub: PushSubscriptionRow, payload: PushPayload, urgent: boolean): Promise<boolean> {
  const keys = await vapidKeys();
  const admin = createAdminClient();
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      {
        TTL: 12 * 60 * 60,
        urgency: urgent ? "high" : "normal",
        topic: payload.tag ? payload.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) : undefined,
        vapidDetails: { subject: `mailto:${SITE.email}`, publicKey: keys.publicKey, privateKey: keys.privateKey },
        timeout: 8000,
      },
    );
    await admin.from("push_subscriptions").update({ last_success_at: new Date().toISOString(), failures: 0 }).eq("id", sub.id);
    return true;
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410 || status === 403 || sub.failures >= 4) {
      // The phone unsubscribed, the app was removed, or it keeps failing.
      await admin.from("push_subscriptions").delete().eq("id", sub.id);
    } else {
      await admin.from("push_subscriptions").update({ failures: sub.failures + 1 }).eq("id", sub.id);
      console.error("[push] send failed", status ?? (e as Error).message);
    }
    return false;
  }
}

export async function sendToUser(userId: string, payload: PushPayload, urgent = true) {
  const { data: subs } = await createAdminClient().from("push_subscriptions").select("*").eq("user_id", userId);
  const results = await Promise.all((subs ?? []).map((s) => sendOne(s, payload, urgent)));
  return { devices: results.length, sent: results.filter(Boolean).length };
}

const URGENT = new Set(["new_message", "booking_request", "request_accepted", "payment_held", "handed", "delivered", "dispute_opened"]);

function payloadFor(n: PendingPushRow): PushPayload {
  const t = createTranslator(getMessages(n.locale === "am" ? "am" : "en"));
  const { title, body } = notificationText(t, { ...n, is_read: false });
  const m = n.metadata ?? {};
  // All messages in one booking chat replace each other on the phone instead of piling up.
  const tag = n.type === "new_message" && typeof m.match_id === "string" ? `chat-${m.match_id}` : `n-${n.id}`;
  return { title: title.slice(0, 120), body: (body || "").slice(0, 240), url: n.link || "/dashboard/notifications", tag };
}

/** Sends every notification that's waiting. Safe to call at any time and from several places at once. */
export async function dispatchPending() {
  const { data, error } = await createAdminClient().rpc("claim_pending_pushes", { p_limit: 200 });
  if (error) {
    console.error("[push] claim failed", error.message);
    return { notifications: 0, sent: 0 };
  }
  let sent = 0;
  for (const n of data ?? []) {
    const r = await sendToUser(n.user_id, payloadFor(n), URGENT.has(n.type));
    sent += r.sent;
  }
  return { notifications: (data ?? []).length, sent };
}
