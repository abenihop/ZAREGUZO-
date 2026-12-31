import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNextPath } from "@/lib/auth/redirects";
import { twoStepPath } from "@/lib/auth/session";
import { sendWelcomeOnce } from "@/lib/auth/welcome";
import { OAUTH_INTENT_COOKIE } from "@/lib/auth/oauth";
import { trackEvent } from "@/lib/analytics/track";

/**
 * Where Google and Apple send people back. Same rules as a password login:
 * suspended or banned accounts are signed straight out, and admins still
 * confirm with their authenticator app. Brand-new members get their language,
 * their sending/travelling choice and any invite code applied.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const code = searchParams.get("code");
  const back = (error: string) => {
    const res = NextResponse.redirect(new URL(`/login?error=${error}&next=${encodeURIComponent(next)}`, request.url));
    res.cookies.delete(OAUTH_INTENT_COOKIE);
    return res;
  };
  // Cancelled on the Google/Apple screen, or the provider reported a problem.
  if (!code || searchParams.get("error")) return back("oauth_failed");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return back("oauth_failed");

  const admin = createAdminClient();
  const { data: profile } = await admin.from("users").select("account_status, role, created_at, preferred_language").eq("id", data.user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") {
    await supabase.auth.signOut();
    return back(profile?.account_status === "banned" ? "account_banned" : "account_suspended");
  }

  // A member created in the last few minutes is new: apply what they chose on our sign-up page.
  const isNew = Date.now() - new Date(profile.created_at).getTime() < 10 * 60_000;
  if (isNew && profile.role !== "admin" && profile.role !== "hub_staff") {
    let intent: { role?: string; ref?: string } = {};
    try {
      intent = JSON.parse(decodeURIComponent(request.cookies.get(OAUTH_INTENT_COOKIE)?.value ?? "{}"));
    } catch {}
    const lang = request.cookies.get("zg_lang")?.value === "am" ? "am" : "en";
    const update: { preferred_language: "en" | "am"; role?: "traveler" } = { preferred_language: lang };
    if (intent.role === "traveler") update.role = "traveler";
    await admin.from("users").update(update).eq("id", data.user.id);
    if (typeof intent.ref === "string" && /^[A-HJ-NP-Z2-9]{8}$/.test(intent.ref.toUpperCase())) {
      const { data: applied } = await admin.rpc("apply_referral", { p_user: data.user.id, p_code: intent.ref.toUpperCase() });
      if (applied) await trackEvent("referral_signup");
    }
    await trackEvent("signup_completed");
  }
  await sendWelcomeOnce(data.user.id);

  const res = NextResponse.redirect(new URL(profile.role === "admin" ? twoStepPath(next) : next, request.url));
  res.cookies.delete(OAUTH_INTENT_COOKIE);
  return res;
}
