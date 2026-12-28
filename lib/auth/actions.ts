"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { twoStepPath } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPasswordResetEmail } from "./password-reset";
import { safeNextPath } from "./redirects";
import { sendWelcomeOnce } from "./welcome";
import { createAccountAndSendConfirmation, resendConfirmationEmail } from "./confirmation";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name").max(120),
  email: z.email("Please enter a valid email").trim().toLowerCase(),
  password: z.string().min(8, "Use at least 8 characters").max(72),
  role: z.enum(["traveler", "sender"]),
  country: z.string().trim().max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, "Please enter a valid phone number")
    .optional()
    .or(z.literal("")),
  preferredLanguage: z.enum(["en", "am"]).default("en"),
  next: z.string().optional(),
  referralCode: z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{8}$/).optional().or(z.literal("")),
});

/** Email + password sign-up. The confirmation email is sent through Resend (lib/auth/confirmation.ts). */
export async function signUp(input: z.input<typeof signUpSchema>): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please check the form", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const { email, password, fullName, role, country, phone, preferredLanguage, next, referralCode } = parsed.data;

  const outcome = await createAccountAndSendConfirmation({
    email,
    password,
    fullName,
    role,
    country,
    phone: phone || undefined,
    preferredLanguage,
    next,
    referralCode: referralCode || undefined,
  });
  if (outcome === "error") return { ok: false, error: "We couldn't send your confirmation email. Please try again in a minute." };
  // "exists" (already confirmed) gets the same answer, so the form never reveals who has an account.
  return { ok: true, message: "Check your email to confirm your account." };
}

const signInSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1),
  next: z.string().optional(),
});

/**
 * Email + password sign-in. Blocks suspended/banned accounts even if Auth
 * still accepts the password, and routes forced password resets.
 */
export async function signIn(input: z.input<typeof signInSchema>): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_credentials" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error || !data.user) {
    if (error?.code === "email_not_confirmed") return { ok: false, error: "email_not_verified" };
    if (error?.code === "user_banned") return { ok: false, error: "account_suspended" };
    return { ok: false, error: "invalid_credentials" };
  }

  const { data: profile } = await createAdminClient()
    .from("users")
    .select("account_status, force_password_reset, role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || profile.account_status !== "active") {
    await supabase.auth.signOut();
    return { ok: false, error: profile?.account_status === "banned" ? "account_banned" : "account_suspended" };
  }
  await sendWelcomeOnce(data.user.id);
  if (profile.force_password_reset) redirect("/reset-password?forced=1");
  // Admins confirm every login with their authenticator app before anything else.
  if (profile.role === "admin") redirect(twoStepPath(safeNextPath(parsed.data.next)));
  redirect(safeNextPath(parsed.data.next));
}

/**
 * Sends a new sign-up confirmation link. Always reports success, so the form
 * never reveals whether an account exists or is already confirmed.
 */
export async function resendConfirmation(input: { email: string; next?: string }): Promise<ActionResult> {
  const email = z.email().safeParse(input.email.trim().toLowerCase());
  if (!email.success) return { ok: false, error: "invalid_email" };
  await resendConfirmationEmail(email.data, input.next);
  return { ok: true };
}

/** Signs out, then opens the login page so another account can continue to `next`. */
export async function signOutToLogin(next?: string) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const path = safeNextPath(next);
  redirect(`/login?next=${encodeURIComponent(path)}`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/**
 * Sends a branded password-reset email through Resend. Always reports success,
 * so the form never reveals whether an email address is registered.
 */
export async function requestPasswordReset(input: { email: string }): Promise<ActionResult> {
  const email = z.email().safeParse(input.email.trim().toLowerCase());
  if (!email.success) return { ok: false, error: "Please enter a valid email" };
  await sendPasswordResetEmail(email.data);
  return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
}

const newPasswordSchema = z.object({ password: z.string().min(8, "Use at least 8 characters").max(72) });

/** Sets a new password for the signed-in user (after following a reset link) and clears forced resets. */
export async function updatePassword(input: { password: string }): Promise<ActionResult> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid password" };

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, error: "Your reset link has expired. Please request a new one." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: error.message };

  await createAdminClient().from("users").update({ force_password_reset: false }).eq("id", userData.user.id);
  return { ok: true, message: "Your password has been updated." };
}
