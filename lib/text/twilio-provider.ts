import "server-only";
import { serverEnv } from "@/lib/env";
import type { TextMessage, TextProvider } from "./provider";

/**
 * Twilio Programmable Messaging over its REST API (no SDK needed).
 * Active only when TEXT_PROVIDER=twilio and the credentials are set.
 *
 * TODO (when the account exists): WhatsApp messages sent outside a 24-hour
 * customer reply window must use a pre-approved template ("Content SID").
 * Register the reminder templates in Twilio, then send ContentSid and
 * ContentVariables here instead of Body for the whatsapp channel.
 */
export const TwilioTextProvider: TextProvider = {
  name: "twilio",
  supports(channel) {
    const base = Boolean(serverEnv.twilioAccountSid() && serverEnv.twilioAuthToken());
    return base && Boolean(channel === "sms" ? serverEnv.twilioSmsFrom() : serverEnv.twilioWhatsAppFrom());
  },
  async send(m: TextMessage) {
    const sid = serverEnv.twilioAccountSid();
    const from = m.channel === "sms" ? serverEnv.twilioSmsFrom() : `whatsapp:${serverEnv.twilioWhatsAppFrom()}`;
    const to = m.channel === "sms" ? m.to : `whatsapp:${m.to}`;
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${serverEnv.twilioAuthToken()}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: from, Body: m.body }),
    });
    const json = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
    if (!res.ok || !json.sid) throw new Error(json.message ?? `Twilio error ${res.status}`);
    return { id: json.sid };
  },
};
