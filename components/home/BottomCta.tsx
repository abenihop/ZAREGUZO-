import { Globe2 } from "lucide-react";
import Link from "next/link";
import { CtaBackdrop } from "@/components/ui/CtaBackdrop";
import { getTranslations } from "@/lib/i18n/server";

export async function BottomCta() {
  const { t } = await getTranslations();

  return (
    <section className="container-page py-12 lg:py-16" aria-labelledby="bottom-cta-title">
      <div className="relative isolate overflow-hidden rounded-card bg-[#0B1220] px-6 py-10 text-center text-white sm:px-10 sm:py-14">
        <CtaBackdrop />
        <h2 id="bottom-cta-title" className="text-2xl font-extrabold sm:text-3xl lg:text-4xl">
          {t("home.bottomCta.title")}
        </h2>
        <p className="mt-3 text-lg text-white/85">{t("home.bottomCta.subtitle")}</p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold ring-1 ring-white/20"><Globe2 aria-hidden className="h-4 w-4" strokeWidth={2} />{t("home.bottomCta.expanding")}</p>
        <div className="mt-8">
          <Link href="/signup" className="btn-primary w-full px-10 text-base sm:w-auto">
            {t("cta.getStarted")}
          </Link>
        </div>
      </div>
    </section>
  );
}
