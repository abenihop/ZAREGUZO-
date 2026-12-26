import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false } };

export default async function AccountDeletedPage() {
  const { t } = await getTranslations();
  return (
    <div className="container-page max-w-xl py-16 text-center lg:py-24">
      <p aria-hidden className="text-5xl">👋</p>
      <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">{t("account.deleted.title")}</h1>
      <p className="mt-3 text-lg text-ink-muted">{t("account.deleted.body")}</p>
      <Link href="/" className="btn-primary mt-8 w-full sm:w-auto">{t("account.deleted.home")}</Link>
    </div>
  );
}
