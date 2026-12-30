import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser, isAdminSession } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/components/auth/AuthShell";
import { TwoStepForm } from "@/components/auth/TwoStepForm";

export const generateMetadata = localizedMetadata({ title: "Two-step login", robots: { index: false } }, "meta.titles.twoStep");

/**
 * Admins confirm each login with a 6-digit code from an authenticator app.
 * The first time, they link the app by scanning a QR code. (Admin-only, so
 * English only, like the rest of the admin area.)
 */
export default async function TwoStepPage({ searchParams }: PageProps<"/two-step">) {
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined, "/admin");
  const user = await requireUser(`/two-step?next=${encodeURIComponent(next)}`);
  if (user.profile.role !== "admin") redirect("/dashboard");
  if (isAdminSession(user)) redirect(next);

  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const hasApp = (data?.totp ?? []).length > 0;

  return (
    <AuthShell
      title={hasApp ? "Enter your login code" : "Set up two-step login"}
      subtitle={
        hasApp
          ? "Open your authenticator app and enter the 6-digit code for Zareguzo."
          : "Admin accounts can see ID documents, bank details and payouts, so every admin login needs a code from an authenticator app as well as a password."
      }
    >
      <TwoStepForm mode={hasApp ? "verify" : "setup"} next={next} />
    </AuthShell>
  );
}
