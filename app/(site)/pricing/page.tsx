import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import { CheckCircle2, Scale, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";
import { serverEnv } from "@/lib/env";
import { SITE } from "@/lib/site";
import { formatMoney } from "@/lib/format";
import { ROUTES, routeHref } from "@/lib/routes-data";
import { cityName } from "@/components/journeys/JourneyCard";
import { CardGrid, CtaBand, PageHero, Section } from "@/components/content/Page";

export const generateMetadata = localizedMetadata(withShare("/pricing", {
  title: "Pricing",
  description: "Free to join, no subscription. Travellers set their price per kg; our deliveries are affordable price.",
}), "meta.titles.pricing");

export default async function PricingPage() {
  const { t, locale } = await getTranslations();
  const fee = serverEnv.platformFeePercent();
  const payout = (75 * (1 - fee / 100)).toFixed(2).replace(/\.00$/, "");
  const points = t.items<{ title: string; body: string }>("pages.pricing.points").map((p) => ({ ...p, body: p.body.replace("{fee}", String(fee)) }));

  return (
    <>
      <PageHero pill={t("pages.pricing.pill")} title={t("pages.pricing.title")} intro={t("pages.pricing.intro")} tint="bg-tint-green" />
      <div className="container-page pt-12 lg:pt-16">
        <CardGrid items={points} icons={[CheckCircle2, Scale, ShieldCheck]} tone="green" />
      </div>

      <Section id="routes" title={t("pages.pricing.tableTitle")} intro={t("pages.pricing.tableHint")}>
        <table className="rtable max-w-3xl">
          <thead>
            <tr>
              <th scope="col">{t("pages.pricing.route")}</th>
              <th scope="col">{t("pages.pricing.perKg")}</th>
              <th scope="col">{t("pages.pricing.time")}</th>
            </tr>
          </thead>
          <tbody>
            {ROUTES.map((r) => (
              <tr key={r.slug}>
                <td data-label="">
                  <Link href={routeHref(r)} className="btn-ghost">
                    {cityName(t, r.from)} → {cityName(t, r.to)}
                  </Link>
                </td>
                <td data-label={t("pages.pricing.perKg")} className="align-middle font-bold">
                  {t("routes.priceFrom", { price: t("journeys.card.perKg", { price: formatMoney(r.priceFrom.amount, r.priceFrom.currency, locale) }) })}
                </td>
                <td data-label={t("pages.pricing.time")} className="align-middle">{t("routes.hours", { h: r.hours })}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 max-w-3xl text-sm text-ink-muted">{t("pages.pricing.tableNote")}</p>
      </Section>

      <Section title={t("pages.pricing.exampleTitle")} className="bg-surface">
        <div className="grid gap-4 lg:gap-6 lg:grid-cols-2">
          <p className="rounded-card border border-line bg-white p-5 text-lg">{t("pages.pricing.example", { fee, payout })}</p>
          <div className="rounded-card border border-accent-500/30 bg-tint-yellow p-5">
            <h3 className="h3-card">{t(SITE.welcomeCreditActive ? "pages.pricing.creditTitle" : "pages.pricing.freeTitle")}</h3>
            <p className="mt-1 text-ink-muted">{t(SITE.welcomeCreditActive ? "pages.pricing.creditBody" : "pages.pricing.freeBody")}</p>
          </div>
        </div>
      </Section>

      <CtaBand title={t("pages.how.cta")} body={t("pages.how.ctaBody")} href="/live-journeys" label={t("pages.pricing.cta")} secondary={{ href: "/how-it-works", label: t("nav.howItWorks") }} />
    </>
  );
}
