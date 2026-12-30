import { localizedMetadata } from "@/lib/i18n/metadata";
import { Hand } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({ title: "Account deleted", robots: { index: false } }, "meta.titles.accountDeleted");

export default async function AccountDeletedPage() {
  const { t } = await getTranslations();
  return (
    <div className="container-page max-w-xl py-16 text-center lg:py-24">
      <IconBox icon={Hand} size="xl" tone="blue" className="mx-auto" />
      <h1 className="h1-page mt-4">{t("account.deleted.title")}</h1>
      <p className="mt-3 text-lg text-ink-muted">{t("account.deleted.body")}</p>
      <Link href="/" className="btn-primary mt-8 w-full sm:w-auto">{t("account.deleted.home")}</Link>
    </div>
  );
}
