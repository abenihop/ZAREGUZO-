import { Compass } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";

export async function NotFoundContent() {
  const { t } = await getTranslations();
  return (
    <section className="container-page py-20 text-center sm:py-28">
      <IconBox icon={Compass} size="xl" tone="blue" className="mx-auto" />
      <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">{t("notFound.title")}</h1>
      <p className="mt-3 text-ink-muted">{t("notFound.body")}</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link href="/" className="btn-primary">
          {t("notFound.home")}
        </Link>
        <Link href="/live-journeys" className="btn-secondary">
          {t("notFound.journeys")}
        </Link>
      </div>
    </section>
  );
}
