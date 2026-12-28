import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv, serverEnv } from "@/lib/env";

/**
 * Incoming text replies (Twilio "A message comes in" webhook, SMS and
 * WhatsApp). A STOP reply switches the member's text reminders off.
 * Twilio also blocks further SMS to that number itself.
 * Set the webhook URL in Twilio to https://www.zareguzo.site/api/webhooks/text
 */
export const dynamic = "force-dynamic";

const STOP_WORDS = new Set(["stop", "stopall", "unsubscribe", "cancel", "end", "quit", "አቁም"]);
const twiml = (status = 200) => new Response("<Response/>", { status, headers: { "content-type": "text/xml" } });

function validSignature(url: string, params: URLSearchParams, signature: string, token: string) {
  const data = url + [...params.keys()].sort().map((k) => k + (params.get(k) ?? "")).join("");
  const expected = createHmac("sha1", token).update(data, "utf8").digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const token = serverEnv.twilioAuthToken();
  if (serverEnv.textProvider() !== "twilio" || !token) return new Response("Text messages are not connected", { status: 503 });

  const params = new URLSearchParams(await request.text());
  const url = `${publicEnv.appUrl()}/api/webhooks/text`;
  if (!validSignature(url, params, request.headers.get("x-twilio-signature") ?? "", token)) return new Response("Bad signature", { status: 403 });

  const word = (params.get("Body") ?? "").trim().toLowerCase();
  if (STOP_WORDS.has(word)) {
    const from = (params.get("From") ?? "").replace(/^whatsapp:/, "");
    const { error } = await createAdminClient().rpc("text_reminders_stop", { p_phone: from });
    if (error) console.error("[text] STOP failed", error.message);
  }
  return twiml();
}
