import { CheckCircle2, Gift, Package, Plane } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";
import { SITE } from "@/lib/site";
import { getCurrentUser } from "@/lib/auth/session";

export async function Hero() {
  const [{ t }, user] = await Promise.all([getTranslations(), getCurrentUser().catch(() => null)]);
  // Signed in: straight to the form. Signed out: sign up first, then the form.
  const sendHref = user ? "/post/item" : "/signup?role=sender&next=/post/item";

  return (
    <section className="on-dark relative isolate overflow-hidden bg-[#0a1223] text-white">
      {/* Airliner and suitcases at sunset: the same photo as the share preview (626×417 as supplied). */}
      {/* Phones: full width. Desktop: the right two-thirds, so the plane and suitcases sit beside the
          headline rather than behind it, and the small photo is stretched less. */}
      <div aria-hidden className="absolute inset-0 -z-20 lg:left-[34%]">
        <Image
          src="/images/photo_2026-12-29_00-07-10.jpg"
          alt=""
          fill
          preload
          sizes="(min-width: 1024px) 66vw, 100vw"
          className="object-cover object-[65%_center] lg:object-[75%_center]"
        />
        <div className="absolute inset-y-0 left-0 hidden w-1/3 bg-gradient-to-r from-[#0a1223] to-transparent lg:block" />
      </div>
      {/* Phones: an even, darker wash so text reads over the plane at 320–430px. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 lg:hidden"
        style={{ backgroundImage: "linear-gradient(to bottom, rgba(10,18,35,0.78) 0%, rgba(10,18,35,0.72) 50%, rgba(10,18,35,0.84) 100%)" }}
      />
      {/* Desktop: dark on the left behind the text, clear on the right over the plane, plus a bottom fade under the buttons and pill. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 hidden lg:block"
        style={{
          backgroundImage:
            "linear-gradient(to top, rgba(10,18,35,0.65) 0%, rgba(10,18,35,0) 40%), linear-gradient(to right, rgba(10,18,35,0.88) 0%, rgba(10,18,35,0.55) 45%, rgba(10,18,35,0.18) 75%, rgba(10,18,35,0.10) 100%)",
        }}
      />

      <div className="container-page py-16 sm:py-20 lg:py-28">
        <div className="max-w-3xl">
          <h1 className="h1-hero">{t("hero.title")}</h1>
          <p className="mt-5 text-lg text-white/90 sm:text-xl">{t("hero.subtitle")}</p>
          <p className="mt-3 text-base text-white/85">
            {t("hero.line")}{" "}
            <Link href="/trust-safety#prohibited-items" className="inline-flex min-h-11 items-center font-semibold text-white underline decoration-accent-500 decoration-2 underline-offset-4 hover:text-accent-500">
              {t("hero.whatCanISend")}
            </Link>
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href={sendHref} className="btn-primary w-full px-7 text-base sm:w-auto">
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
