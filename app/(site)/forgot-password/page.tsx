import type { Metadata } from "next";
import { getTranslations } from "@/lib/i18n/server";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/PasswordForms";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default async function ForgotPasswordPage() {
  const { t } = await getTranslations();
  return (
    <AuthShell title={t("auth.forgot.title")} subtitle={t("auth.forgot.body")}>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
