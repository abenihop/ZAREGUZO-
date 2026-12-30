import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { isLocale } from "@/lib/i18n/config";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { getResend } from "./client";
import { renderEmail } from "./templates";
import type { EmailTemplate, EmailTemplateData } from "./types";
import { EMAIL_CATEGORIES, categoryOf, manageEmailsUrl, unsubscribeUrl } from "./preferences";
import { cityLabelKey } from "@/lib/site";
import { createTranslator } from "@/lib/i18n/translate";
import { getMessages } from "@/lib/i18n/dictionaries";

/** Route and city fields ("London → Addis Ababa") in the reader's language. */
function localizeCities<D>(data: D, locale: Locale): D {
  if (locale === "en" || !data || typeof data !== "object") return data;
  const t = createTranslator(getMessages(locale));
  const city = (c: string) => {
    const k = cityLabelKey(c.trim());
    return k ? t(k) : c;
  };
  const out: Record<string, unknown> = { ...(data as Record<string, unknown>) };
  for (const key of ["route", "city"]) {
    const v = out[key];
    if (typeof v === "string" && v) out[key] = v.split(" → ").map(city).join(" → ");
  }
  return out as D;
}

export type SendEmailInput<T extends EmailTemplate> = {
  template: T;
  to: string;
  data: EmailTemplateData[T];
  /** Links the log row to a user and picks their preferred language. */
  userId?: string | null;
  /** Overrides the user's preferred language. */
  locale?: Locale;
};

export type SendEmailResult = { ok: true; id: string | null } | { ok: false; error: string };

/**
 * Sends a transactional email through Resend and records it in email_logs.
 * Never throws: an email failure must not break the action that triggered it.
 */
export async function sendEmail<T extends EmailTemplate>(input: SendEmailInput<T>): Promise<SendEmailResult> {
  const admin = safeAdmin();
  let locale: Locale = input.locale ?? "en";

  const category = categoryOf(input.template);
  if (input.userId && admin && (!input.locale || category)) {
    const { data } = await admin.from("users").select("*").eq("id", input.userId).maybeSingle();
    if (!input.locale && data && isLocale(data.preferred_language)) locale = data.preferred_language;
    // Optional emails respect the member's email settings.
    if (category && data && (data as Record<string, unknown>)[EMAIL_CATEGORIES[category]] === false) {
      return { ok: false, error: "opted_out" };
    }
  }
  const optOut =
    category && input.userId
      ? { unsubscribeUrl: unsubscribeUrl(input.userId, category), manageUrl: manageEmailsUrl(), oneClick: unsubscribeUrl(input.userId, category, true) }
      : null;

  let result: SendEmailResult;
  try {
    const { subject, react } = renderEmail(input.template, localizeCities(input.data, locale), locale, optOut);
    const { data, error } = await getResend().emails.send({
      from: serverEnv.emailFrom(),
      to: [input.to],
      replyTo: serverEnv.emailReplyTo(),
      subject,
      react,
      tags: [{ name: "template", value: input.template }],
      ...(optOut ? { headers: { "List-Unsubscribe": `<${optOut.oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
    });
    result = error ? { ok: false, error: `${error.name}: ${error.message}` } : { ok: true, id: data?.id ?? null };
  } catch (err) {
    result = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  if (admin) {
    const { error: logError } = await admin.from("email_logs").insert({
      user_id: input.userId ?? null,
      to_email: input.to,
      template: input.template,
      resend_id: result.ok ? result.id : null,
      status: result.ok ? "sent" : "failed",
      error: result.ok ? null : result.error.slice(0, 2000),
    });
    if (logError) console.error("[email] could not write email_logs:", logError.message);
  }
  if (!result.ok) console.error(`[email] ${input.template} to user ${input.userId ?? "-"} failed:`, result.error);
  return result;
}

function safeAdmin() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}
