import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";
import { formatMoney } from "@/lib/format";
import { ROUTES, ROUTE_REGIONS, routeHref, type RouteRegion } from "@/lib/routes-data";
import { cityName } from "@/components/journeys/JourneyCard";
import { PageHero } from "@/components/content/Page";
import { getCurrentUser } from "@/lib/auth/session";
import { CityRequestForm } from "@/components/city-requests/CityRequestForm";

export const generateMetadata = localizedMetadata(withShare("/routes", {
  title: "All Delivery Routes",
  description: "Send parcels to and from Addis Ababa: the UK, US, Canada, Europe, the Gulf, Africa and Asia, with ID-verified travellers.",
  alternates: { canonical: "/routes" },
}), "meta.titles.routes");

/** The same pastel tints as the homepage corridor cards, one per region. */
const TINT: Record<RouteRegion, string> = {
  uk: "bg-tint-blue",
  northAmerica: "bg-tint-green",
  europe: "bg-tint-purple",
  middleEast: "bg-tint-yellow",
  africa: "bg-tint-orange",
  asia: "bg-tint-purple",
  thailand: "bg-tint-green",
  ukRail: "bg-tint-cyan",
  fromAddis: "bg-tint-yellow",
};

export default async function RoutesIndexPage() {
  const [{ t, locale }, me] = await Promise.all([getTranslations(), getCurrentUser().catch(() => null)]);
  return (
    <>
      <PageHero pill={t("routes.index.pill")} title={t("routes.index.title")} intro={t("routes.index.intro")} tint="bg-tint-orange" />
      <div className="container-page space-y-12 py-12 lg:py-16">
        {ROUTE_REGIONS.map((region) => {
          const routes = ROUTES.filter((r) => r.region === region);
          if (routes.length === 0) return null;
          return (
            <section key={region} aria-labelledby={`region-${region}`}>
              <h2 id={`region-${region}`} className="h2-section">
                {t(`routes.index.regions.${region}`)}
              </h2>
              <ul className="mt-6 grid gap-4 lg:gap-6 sm:grid-cols-2 lg:grid-cols-3" data-reveal-stagger>
                {routes.map((r) => (
                  <li key={r.slug}>
                    <Link href={routeHref(r)} className={`card lift flex min-h-14 items-center justify-between gap-3 px-5 py-4 hover:text-brand-600 ${TINT[region]}`}>
                      <span>
                        <span className="block font-bold">
                          {cityName(t, r.from)} <span className="text-accent-500">→</span> {cityName(t, r.to)}
                        </span>
                        <span className="mt-0.5 block text-sm text-ink-muted">
                          {t("routes.index.from", { price: t("journeys.card.perKg", { price: formatMoney(r.priceFrom.amount, r.priceFrom.currency, locale) }) })} · {t("routes.hours", { h: r.hours })}
                        </span>
                      </span>
                      <ArrowRight aria-hidden className="h-5 w-5 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <div id="request" className="scroll-mt-24">
          <CityRequestForm className="max-w-3xl" defaultEmail={me?.profile?.email ?? ""} />
        </div>
        <p className="max-w-3xl text-ink-muted">
          {t("routes.index.otherCity")}{" "}
          <Link href="/live-journeys" className="btn-ghost">
            {t("nav.liveJourneys")} →
          </Link>
        </p>
      </div>
    </>
  );
}
