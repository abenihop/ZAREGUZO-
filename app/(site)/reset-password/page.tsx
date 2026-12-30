import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthShell, FormAlert } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/PasswordForms";

export const generateMetadata = localizedMetadata({ title: "Choose a new password", robots: { index: false } }, "meta.titles.resetPassword");

/** Reached from the reset email (via /auth/confirm, which signs the user in) or a forced reset. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const sp = await searchParams;
  const { t } = await getTranslations();
  const user = await getCurrentUser();

  return (
    <AuthShell title={t("auth.reset.title")} subtitle={sp.forced ? t("auth.reset.forced") : undefined}>
      {user ? (
        <ResetPasswordForm />
      ) : (
        <div className="space-y-4">
          <FormAlert tone="error">{t("auth.reset.expired")}</FormAlert>
          <Link href="/forgot-password" className="btn-primary w-full">
            {t("auth.forgot.submit")}
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
