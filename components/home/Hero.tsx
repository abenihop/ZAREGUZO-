import { CheckCircle2, Gift, Package, Plane } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";
import { SITE } from "@/lib/site";

export async function Hero() {
  const { t } = await getTranslations();

  return (
    <section className="relative isolate overflow-hidden bg-[#0c122a] text-white">
      {/* Wing above the clouds at sunset, supplied by the Zareguzo team (1280×562). A 2400px-wide version would look sharper on large screens. */}
      <Image
        src="/images/hero-wing-sunset.jpg"
        alt=""
        fill
        preload
        sizes="100vw"
        className="-z-20 object-cover object-[72%_center]"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-black/60 via-black/45 to-black/65 lg:bg-gradient-to-r lg:from-black/65 lg:via-black/35 lg:to-transparent" />

      <div className="container-page py-16 sm:py-20 lg:py-28">
        <div className="max-w-3xl">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-6xl">{t("hero.title")}</h1>
          <p className="mt-5 text-lg text-white/90 sm:text-xl">{t("hero.subtitle")}</p>
          <p className="mt-3 text-base text-white/85">
            {t("hero.line")}{" "}
            <Link href="/trust-safety#prohibited-items" className="inline-flex min-h-11 items-center font-semibold text-white underline decoration-accent-500 decoration-2 underline-offset-4 hover:text-accent-500">
              {t("hero.whatCanISend")}
            </Link>
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/live-journeys" className="btn-primary w-full px-7 text-base sm:w-auto">
              <Package aria-hidden className="h-5 w-5" strokeWidth={2} /> {t("hero.sendItem")}
            </Link>
            <Link
              href="/signup?role=traveler&next=/post/trip"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-white/40 bg-white/10 px-7 text-base font-semibold text-white backdrop-blur transition-colors hover:bg-white/20 sm:w-auto"
            >
              <Plane aria-hidden className="mr-2 h-5 w-5" strokeWidth={2} /> {t("hero.earn")}
            </Link>
          </div>

          <p className="mt-6 inline-flex max-w-full items-start gap-2 rounded-2xl bg-white/10 px-4 py-2 text-sm text-white ring-1 ring-white/20 backdrop-blur">
            {SITE.welcomeCreditActive ? <Gift aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" strokeWidth={2} /> : <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" strokeWidth={2} />}
            <span>{t(SITE.welcomeCreditActive ? "hero.promo" : "hero.promoNoCredit")}</span>
          </p>
          <p className="mt-5">
            <Link href="/business" className="inline-flex min-h-11 items-center text-sm font-semibold text-white/90 underline-offset-4 hover:text-white hover:underline">
              {t("hero.businessLink")}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
