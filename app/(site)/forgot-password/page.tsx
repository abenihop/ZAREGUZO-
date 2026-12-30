import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { getTranslations } from "@/lib/i18n/server";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/PasswordForms";

export const generateMetadata = localizedMetadata({ title: "Reset your password", robots: { index: false } }, "meta.titles.forgotPassword");

export default async function ForgotPasswordPage() {
  const { t } = await getTranslations();
  return (
    <AuthShell title={t("auth.forgot.title")} subtitle={t("auth.forgot.body")}>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
