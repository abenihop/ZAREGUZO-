import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import type { TextChannel, TextProvider } from "./provider";
import { ConsoleTextProvider } from "./console-provider";
import { TwilioTextProvider } from "./twilio-provider";
import { renderText, type TextTemplate } from "./templates";

export function textProvider(): TextProvider | null {
  const p = serverEnv.textProvider();
  if (p === "twilio") return TwilioTextProvider;
  if (p === "console") return ConsoleTextProvider;
  return null;
}

/** True when at least one channel can actually send. */
export const textRemindersLive = () => {
  const p = textProvider();
  return Boolean(p && (p.supports("sms") || p.supports("whatsapp")));
};

/** "+44 7700 900123" → "+447700900123" (E.164), or null if it doesn't look like one. */
export function toE164(phone: string | null | undefined) {
  const digits = (phone ?? "").replace(/[^0-9+]/g, "");
  const e = digits.startsWith("+") ? digits : digits.startsWith("00") ? `+${digits.slice(2)}` : null;
  return e && /^\+[1-9][0-9]{7,14}$/.test(e) ? e : null;
}
export const maskPhone = (e164: string) => `${e164.slice(0, 3)}•••••${e164.slice(-3)}`;

type Result = { status: "sent" | "failed" | "skipped"; reason?: string };

/**
 * Sends a reminder text to a member who turned text reminders on, in
 * their language, and logs it. Never throws.
 */
export async function sendText(opts: { userId: string; template: TextTemplate; data: Record<string, string>; force?: { channel: TextChannel; phone: string } }): Promise<Result> {
  const admin = createAdminClient();
  let channel: TextChannel;
  let phone: string | null;
  let locale: "en" | "am" = "en";
  try {
    if (opts.force) {
      channel = opts.force.channel;
      phone = toE164(opts.force.phone);
      const { data: u } = await admin.from("users").select("preferred_language").eq("id", opts.userId).maybeSingle();
      locale = u?.preferred_language === "am" ? "am" : "en";
    } else {
      const { data: u } = await admin.from("users").select("phone, text_reminders, preferred_language, account_status").eq("id", opts.userId).maybeSingle();
      if (!u || u.text_reminders === "off" || u.account_status !== "active") return { status: "skipped", reason: "not opted in" };
      channel = u.text_reminders as TextChannel;
      phone = toE164(u.phone);
      locale = u.preferred_language === "am" ? "am" : "en";
    }
  } catch (e) {
    console.error("[text] lookup failed", e);
    return { status: "failed", reason: "lookup" };
  }

  const log = (status: Result["status"], extra: { provider?: string; provider_id?: string; error?: string } = {}) =>
    admin
      .from("text_logs")
      .insert({ user_id: opts.userId, to_masked: phone ? maskPhone(phone) : null, channel, template: opts.template, status, ...extra })
      .then(({ error }) => error && console.error("[text] log failed", error.message));

  if (!phone) {
    await log("skipped", { error: "No valid phone number (use the +country format)" });
    return { status: "skipped", reason: "no phone" };
  }
  const provider = textProvider();
  if (!provider || !provider.supports(channel)) {
    await log("skipped", { provider: provider?.name, error: "No text provider connected yet" });
    return { status: "skipped", reason: "no provider" };
  }
  try {
    const body = renderText(opts.template, locale, opts.data);
    const { id } = await provider.send({ to: phone, body, channel });
    await log("sent", { provider: provider.name, provider_id: id });
    return { status: "sent" };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[text] send failed", msg);
    await log("failed", { provider: provider.name, error: msg.slice(0, 500) });
    return { status: "failed", reason: msg };
  }
}
