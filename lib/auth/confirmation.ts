import "server-only";
import { trackEvent } from "@/lib/analytics/track";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { sendEmail } from "@/lib/email";
import type { Locale } from "@/lib/i18n/config";
import { safeNextPath } from "./redirects";

/**
 * Sign-up confirmation emails go through Resend, like every other email, instead
 * of Supabase's built-in mailer (which only delivers to the project's own team
 * unless custom SMTP is set up). Supabase creates the secure one-time link; we send it.
 */

function confirmUrl(hashedToken: string, type: "signup" | "magiclink", next?: string) {
  return (
    `${publicEnv.appUrl()}/auth/confirm?type=${type}&token_hash=${encodeURIComponent(hashedToken)}` +
    `&flow=signup&next=${encodeURIComponent(safeNextPath(next))}`
  );
}

export type NewAccount = {
  email: string;
  password: string;
  fullName: string;
  role: "traveler" | "sender";
  country?: string;
  phone?: string;
  preferredLanguage: Locale;
  next?: string;
  /** Invite code from a /join/<code> link. */
  referralCode?: string;
};

/**
 * Creates the account (unconfirmed) and emails the confirmation link.
 * Returns "exists" for an address that already has a confirmed account.
 */
export async function createAccountAndSendConfirmation(a: NewAccount): Promise<"sent" | "exists" | "error"> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "signup",
    email: a.email,
    password: a.password,
    options: {
      data: {
        full_name: a.fullName,
        role: a.role,
        country: a.country,
        phone: a.phone || undefined,
        preferred_language: a.preferredLanguage,
      },
    },
  });
  if (error || !data.properties?.hashed_token) {
    if (error?.code === "email_exists" || error?.status === 422) {
      // Already registered: unconfirmed gets a fresh link, confirmed gets a "just log in" email.
      if (await resendConfirmationEmail(a.email, a.next)) return "sent";
      await sendAccountExistsEmail(a.email);
      return "exists";
    }
    console.error("[auth] sign-up link:", error?.code ?? error?.message);
    return "error";
  }

  const result = await sendEmail({
    template: "confirm_email",
    to: a.email,
    userId: data.user.id,
    locale: a.preferredLanguage,
    data: { name: a.fullName, confirmUrl: confirmUrl(data.properties.hashed_token, "signup", a.next) },
  });
  if (result.ok) await trackEvent("signup_completed");
  if (a.referralCode) {
    const { data: applied, error: refError } = await admin.rpc("apply_referral", { p_user: data.user.id, p_code: a.referralCode });
    if (refError) console.error("[auth] referral:", refError.message);
    else if (applied) await trackEvent("referral_signup");
  }
  return result.ok ? "sent" : "error";
}

/** Sends a new confirmation link, only to an account that exists and isn't confirmed yet. */
export async function resendConfirmationEmail(email: string, next?: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("users")
    .select("id, full_name, email_verified, preferred_language")
    .eq("email", email)
    .maybeSingle();
  if (!profile || profile.email_verified) return false;

  // A one-time login link; opening it also confirms the email address.
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties?.hashed_token) {
    console.error("[auth] resend link:", error?.code ?? error?.message);
    return false;
  }
  const result = await sendEmail({
    template: "confirm_email",
    to: email,
    userId: profile.id,
    locale: profile.preferred_language,
    data: { name: profile.full_name || email, confirmUrl: confirmUrl(data.properties.hashed_token, "magiclink", next) },
  });
  return result.ok;
}

/** Tells an existing, confirmed member that they already have an account. */
async function sendAccountExistsEmail(email: string) {
  const admin = createAdminClient();
  const { data: profile } = await admin.from("users").select("id, full_name, email_verified").eq("email", email).maybeSingle();
  if (!profile?.email_verified) return;
  await sendEmail({
    template: "account_exists",
    to: email,
    userId: profile.id,
    data: { name: profile.full_name || email, loginUrl: `${publicEnv.appUrl()}/login` },
  });
}
