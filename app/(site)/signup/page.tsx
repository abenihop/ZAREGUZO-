import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/redirects";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = localizedMetadata(withShare("/signup", { title: "Create your account" }), "meta.titles.signup");

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNextPath(sp.next) : undefined;
  const user = await getCurrentUser();
  if (user?.profile?.account_status === "active") redirect(next ?? "/dashboard");

  // A traveller signing up from "I'm Travelling" lands on the trip form after confirming.
  const role = sp.role === "traveler" || next?.startsWith("/post/trip") ? "traveler" : "sender";
  const { t } = await getTranslations();

  // Invite links (/join/<code>) arrive here with ?ref=<code>.
  const ref = typeof sp.ref === "string" ? sp.ref.trim().toUpperCase() : "";
  let inviter: string | undefined;
  if (/^[A-HJ-NP-Z2-9]{8}$/.test(ref)) {
    const { data } = await (await createClient()).rpc("referral_inviter", { p_code: ref });
    inviter = data || undefined;
  }

  return (
    <AuthShell title={t("auth.signup.title")} subtitle={t("auth.signup.subtitle")} photo="authSignup" photoPosition="center 15%" quote={t("brand.tagline")}>
      <SignupForm initialRole={role} next={next} referralCode={inviter ? ref : undefined} inviter={inviter} />
    </AuthShell>
  );
}
