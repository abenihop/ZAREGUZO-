import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/redirects";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const generateMetadata = localizedMetadata({ title: "Log in", robots: { index: false } }, "meta.titles.login");

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNextPath(sp.next) : undefined;
  const user = await getCurrentUser();
  if (user?.profile?.account_status === "active") redirect(next ?? "/dashboard");

  const { t } = await getTranslations();
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const notice = sp.updated ? "auth.login.passwordUpdated" : sp.notice === "confirmed" ? "auth.login.confirmed" : undefined;

  return (
    <AuthShell title={t("auth.login.title")} subtitle={t("auth.login.subtitle")} photo="laptop" quote={t("brand.tagline")}>
      <LoginForm next={next} initialError={error} notice={notice} />
    </AuthShell>
  );
}
