import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { sendWelcomeOnce } from "@/lib/auth/welcome";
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
  const isSignupFlow = searchParams.get("flow") === "signup";

  // Supabase sends people back with error details when a link has expired or was already used.
  if (searchParams.get("error_code") || searchParams.get("error")) return failure(request, "link_expired");

  if (tokenHash && typeParam && OTP_TYPES.includes(typeParam as EmailOtpType)) {
    const { data, error } = await supabase.auth.verifyOtp({ type: typeParam as EmailOtpType, token_hash: tokenHash });
    if (error) return failure(request);
    userId = data.user?.id;
    isSignup = typeParam === "signup" || typeParam === "email" || isSignupFlow;
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      // Supabase only issues a code after it has verified the email link, so the
      // address IS confirmed. Logging in automatically fails when the link is opened
      // on another device or inside an email app (the browser that signed up holds
      // the login key). Send them to log in instead of showing an error.
      if (isSignupFlow) return NextResponse.redirect(new URL(`/login?notice=confirmed&next=${encodeURIComponent(next)}`, request.url));
      return failure(request);
    }
    userId = data.user?.id;
    isSignup = isSignupFlow;
  } else {
    return failure(request);
  }

  if (isSignup && userId) await sendWelcomeOnce(userId);
  return NextResponse.redirect(new URL(next, request.url));
}

function failure(request: NextRequest, reason: "link_invalid" | "link_expired" = "link_invalid") {
  return NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
}
