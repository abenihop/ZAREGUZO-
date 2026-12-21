import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/auth/redirects";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Landing point for every email link (sign-up confirmation, password reset,
 * email change). Supports both the token_hash and the PKCE code flow.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type");
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));
  const supabase = await createClient();

  let userId: string | undefined;
  let isSignup = false;

  if (tokenHash && typeParam && OTP_TYPES.includes(typeParam as EmailOtpType)) {
    const { data, error } = await supabase.auth.verifyOtp({ type: typeParam as EmailOtpType, token_hash: tokenHash });
    if (error) return failure(request);
    userId = data.user?.id;
    isSignup = typeParam === "signup" || typeParam === "email";
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return failure(request);
    userId = data.user?.id;
    isSignup = searchParams.get("flow") === "signup";
  } else {
    return failure(request);
  }

  if (isSignup && userId) await sendWelcomeOnce(userId);
  return NextResponse.redirect(new URL(next, request.url));
}

function failure(request: NextRequest) {
  return NextResponse.redirect(new URL("/login?error=link_invalid", request.url));
}

async function sendWelcomeOnce(userId: string) {
  try {
    const admin = createAdminClient();
    const { count } = await admin
      .from("email_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("template", "welcome")
      .eq("status", "sent");
    if (count) return;
    const { data: profile } = await admin.from("users").select("email, full_name").eq("id", userId).maybeSingle();
    if (!profile) return;
    await sendEmail({
      template: "welcome",
      to: profile.email,
      userId,
      data: { name: profile.full_name, dashboardUrl: `${publicEnv.appUrl()}/dashboard` },
    });
  } catch (err) {
    console.error("[auth/confirm] welcome email skipped:", err);
  }
}
