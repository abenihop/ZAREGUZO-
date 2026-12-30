import { withShare } from "@/lib/share-meta";
import { Suspense } from "react";
import { Bone, JourneyGridSkeleton } from "@/components/ui/Skeleton";
import { Photo, type PhotoKey } from "@/components/ui/Photo";
import type { Metadata } from "next";
import Link from "next/link";
import { ShareButtons } from "@/components/share/ShareButtons";
import { CtaBackdrop } from "@/components/ui/CtaBackdrop";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, Banknote, CircleCheck, Coffee, FileText, Gift, Plane, ShieldCheck, Shirt, Smartphone, Stethoscope, TrainFront, type LucideIcon } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import { getTranslations } from "@/lib/i18n/server";
import { ROUTES, routeBySlug, routeHref } from "@/lib/routes-data";
import { formatMoney } from "@/lib/format";
import { searchJourneys } from "@/lib/journeys";
import { EmptyState } from "@/components/ui/EmptyState";
import { NearbyChips } from "@/components/journeys/NearbyChips";
import { ADDIS, suggestNearby } from "@/lib/nearby";
import { JourneyCard, cityName } from "@/components/journeys/JourneyCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbLd, siteUrl } from "@/lib/seo";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";

export const dynamicParams = false;
export function generateStaticParams() {
  return ROUTES.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: PageProps<"/routes/[slug]">): Promise<Metadata> {
  const r = routeBySlug((await params).slug);
  if (!r) return {};
  const { t, locale } = await getTranslations();
  // English keeps the search-result title; Amharic visitors see it in Amharic.
  const title = locale === "am" ? t("meta.titles.routeTitle", { from: cityName(t, r.from), to: cityName(t, r.to) }) : `${r.from} to ${r.to} Delivery`;
  const description = `Send parcels from ${r.from} to ${r.to} with an ID-verified traveller. Escrow-protected payment, from ${formatMoney(r.priceFrom.amount, r.priceFrom.currency)}/kg.`;
  // The picture comes from ./opengraph-image.tsx (the airplane photo with this route).
  return withShare(routeHref(r), { title, description }, { image: null });
}


const CAN_SEND = [
  { key: "clothes", icon: Shirt, photo: "clothes" },
  { key: "medicine", icon: Stethoscope, photo: "medical" },
  { key: "gifts", icon: Gift, photo: "gifts" },
  { key: "electronics", icon: Smartphone, photo: "electronics" },
  { key: "food", icon: Coffee, photo: "food" },
  { key: "documents", icon: FileText, photo: "documents" },
] as { key: "clothes" | "medicine" | "gifts" | "electronics" | "food" | "documents"; icon: LucideIcon; photo?: PhotoKey }[];

export default async function RoutePage({ params }: PageProps<"/routes/[slug]">) {
  const route = routeBySlug((await params).slug);
  if (!route) notFound();

  const { t, locale } = await getTranslations();
  const from = cityName(t, route.from);
  const to = cityName(t, route.to);
  const price = t("journeys.card.perKg", { price: formatMoney(route.priceFrom.amount, route.priceFrom.currency, locale) });
  const time = t("routes.hours", { h: route.hours });
  const searchHref = `/live-journeys?${new URLSearchParams({ from: route.from, to: route.to })}`;
  const related = route.related.map(routeBySlug).filter((r) => r !== undefined);
  const isFeeder = route.kind === "feeder";
  const isOutbound = route.kind === "outbound";

  const serviceLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: `${route.from} to ${route.to} parcel delivery`,
    serviceType: "Peer-to-peer parcel delivery",
    url: `${siteUrl()}${routeHref(route)}`,
    provider: { "@id": `${siteUrl()}/#organization` },
    areaServed: [{ "@type": "City", name: route.from }, { "@type": "City", name: route.to }],
    offers: {
      "@type": "Offer",
      priceCurrency: route.priceFrom.currency,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        minPrice: route.priceFrom.amount,
        priceCurrency: route.priceFrom.currency,
        unitCode: "KGM",
        unitText: "per kg",
      },
    },
  };

  return (
    <>
      <JsonLd
        data={[
          serviceLd,
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Routes", path: "/routes" },
            { name: `${route.from} to ${route.to}`, path: routeHref(route) },
          ]),
        ]}
      />
      {/* Hero */}
      <section className="border-b border-line bg-tint-orange">
        <div className="container-page py-12 lg:py-16">
          <Breadcrumbs label={t("crumbs.label")} className="mb-6" items={[{ label: t("crumbs.home"), href: "/" }, { label: t("crumbs.routes"), href: "/routes" }, { label: `${from} → ${to}` }]} />
          <p className="inline-flex rounded-full bg-white px-3 py-1.5 text-xs font-bold tracking-wide text-accent-700 ring-1 ring-accent-500/30">
            {isFeeder ? t("routes.pillDomestic") : t("routes.pill")}
          </p>
          <h1 className="h1-page mt-5 max-w-3xl">{t("routes.h1", { from, to })}</h1>
          <p className="mt-3 text-xl font-bold text-accent-700">{t("routes.priceFrom", { price })}</p>
          <p className="mt-4 max-w-2xl text-lg text-ink-muted">
            {isFeeder ? t("routes.bodyFeeder", { from }) : isOutbound ? t("routes.bodyOutbound", { to }) : t("routes.bodyInternational", { from })}
          </p>
          <ul className="mt-6 grid max-w-3xl grid-cols-2 gap-2 lg:grid-cols-4">
            {(
              [
                [isFeeder ? TrainFront : Plane, isFeeder ? t("routes.pills.rail", { time }) : t("routes.pills.flight", { time })],
                [Banknote, t("routes.pills.price", { price })],
                [ShieldCheck, t("routes.pills.escrow")],
                [BadgeCheck, t("routes.pills.verified")],
              ] as [LucideIcon, string][]
            ).map(([Icon, p]) => (
              <li key={p} className="flex min-h-11 items-center gap-2 rounded-full bg-white px-3 py-2 text-sm font-semibold ring-1 ring-line">
                <Icon aria-hidden className="h-4 w-4 shrink-0 text-brand-500" strokeWidth={2} />
                {p}
              </li>
            ))}
          </ul>
          <p className="mt-3 max-w-3xl text-sm text-ink-muted">{t("routes.priceNote")}</p>
          <Link href={searchHref} className="btn-primary mt-8 w-full px-7 text-base sm:w-auto">
            {t("routes.sendFrom", { from })}
          </Link>
          <ShareButtons className="mt-6" url={`/routes/${route.slug}`} text={t("share.route", { from, to })} label={t("share.label")} />
        </div>
      </section>

      {/* Upcoming journeys on this route, when there are any (skeleton while they load) */}
      <Suspense fallback={<RouteJourneysSkeleton />}>
        <RouteJourneys from={route.from} to={route.to} searchHref={searchHref} />
      </Suspense>

      {/* How it works */}
      <section className="container-page py-12 lg:py-16" aria-labelledby="route-how">
        <h2 id="route-how" className="h2-section">
          {t("routes.howTitle")}
        </h2>
        <ol className="mt-6 grid gap-4 lg:gap-6 md:grid-cols-3" data-reveal-stagger>
          {(["one", "two", "three"] as const).map((k, i) => (
            <li key={k} className="card p-4 sm:p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent-500 text-lg font-extrabold text-white">{i + 1}</span>
              <h3 className="h3-card mt-4">{isOutbound && k === "three" ? t("routes.howOutbound.title") : t(`routes.how.${k}.title`)}</h3>
              <p className="mt-2 text-ink-muted">{isOutbound && k === "three" ? t("routes.howOutbound.body", { to }) : t(`routes.how.${k}.body`, { from })}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Why use Zareguzo */}
      <section className="bg-surface" aria-labelledby="route-why">
        <div className="container-page py-12 lg:py-16">
          <h2 id="route-why" className="h2-section">
            {t("routes.whyTitle")}
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ...(isFeeder ? [] : [
                    isOutbound
                      ? route.directFlight
                        ? t("routes.whyDirectOut", { to })
                        : t("routes.whyConnectingOut", { to })
                      : route.directFlight
                      ? t("routes.whyDirect", { from })
                      : route.connectsVia
                        ? t("routes.whyVia", { from, via: cityName(t, route.connectsVia) })
                        : t("routes.whyConnecting", { from }),
                  ]),
              ...t.list("routes.why"),
            ].map((w) => (
              <li key={w} className="flex items-start gap-3 rounded-card border border-line bg-white p-4">
                <CircleCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                <span className="font-medium">{w}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* What can I send */}
      <section className="container-page py-12 lg:py-16" aria-labelledby="route-send">
        <h2 id="route-send" className="h2-section">
          {t("routes.canSendTitle")}
        </h2>
        <ul className="mt-6 grid gap-4 lg:gap-6 sm:grid-cols-2 lg:grid-cols-3" data-reveal-stagger>
          {CAN_SEND.map(({ key, icon, photo }) => (
            <li key={key} className="card lift overflow-hidden">
              {photo && (
                <div className="relative aspect-[16/9] bg-tint-blue">
                  <Photo name={photo} />
                </div>
              )}
              <div className="p-5">
              <IconBox icon={icon} />
              <h3 className="mt-3 font-bold">{t(`routes.canSend.${key}.title`)}</h3>
              <p className="mt-1 text-sm text-ink-muted">{t(`routes.canSend.${key}.body`)}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-ink-muted">
          {t("routes.prohibitedNote")}{" "}
          <Link href="/trust-safety#prohibited-items" className="btn-ghost">
            {t("routes.prohibitedLink")}
          </Link>
        </p>
      </section>

      {/* Related routes */}
      <section className="bg-surface" aria-labelledby="route-related">
        <div className="container-page py-12 lg:py-16">
          <h2 id="route-related" className="h2-section">
            {t("routes.relatedTitle")}
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2" data-reveal-stagger>
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={routeHref(r)} className="card lift flex min-h-14 items-center justify-between gap-3 bg-white px-5 py-4 font-bold hover:text-brand-600">
                  <span>
                    {cityName(t, r.from)} <span className="text-accent-500">→</span> {cityName(t, r.to)}
                  </span>
                  <ArrowRight aria-hidden className="h-5 w-5 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Final CTA */}
      <section className="container-page py-12 lg:py-16">
        <div className="relative isolate overflow-hidden rounded-card bg-[#0B1220] px-6 py-12 text-center text-white sm:px-12">
          <CtaBackdrop first={(route.kind === "outbound" ? route.to : route.from).toLowerCase().replace(/ /g, "-")} />
          <h2 className="h2-section">{t("routes.finalTitle", { from, to })}</h2>
          <Link href={searchHref} className="btn-primary mt-6 w-full px-7 text-base sm:w-auto">
            {t("routes.finalButton")} <ArrowRight aria-hidden className="h-5 w-5" />
          </Link>
        </div>
      </section>
    </>
  );
}

async function RouteJourneys({ from, to, searchHref }: { from: string; to: string; searchHref: string }) {
  const { t, locale } = await getTranslations();
  const journeys = (await searchJourneys({ from, to }, 3)).slice(0, 3);
  if (journeys.length === 0) {
    // No travellers on this route yet: point to nearby routes that have some.
    if (from !== ADDIS && to !== ADDIS) return null;
    const nearby = await suggestNearby(from, to, 2);
    const city = from === ADDIS ? to : from;
    return (
      <section className="container-page pt-12 lg:pt-16" aria-labelledby="route-journeys">
        <h2 id="route-journeys" className="sr-only">{t("journeys.title")}</h2>
        <EmptyState
          compact
          icon={Plane}
          title={t(from === ADDIS ? "empty.liveJourneys.titleToCity" : "empty.liveJourneys.titleCity", { city: cityName(t, city) })}
          body={t("empty.liveJourneys.subtitle")}
          cta={{ href: `/post/item?${new URLSearchParams({ from, to })}`, label: t("empty.liveJourneys.cta") }}
        >
          <NearbyChips t={t} chips={nearby.chips} label={t(nearby.nearby ? "empty.liveJourneys.tryNearby" : "empty.liveJourneys.tryBusiest")} className="mt-5" />
        </EmptyState>
      </section>
    );
  }
  return (
    <section className="container-page pt-12 lg:pt-16" aria-labelledby="route-journeys">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="route-journeys" className="h2-section">
          {t("journeys.title")}
        </h2>
        <Link href={searchHref} className="btn-ghost">
          {t("cta.viewAll")}
        </Link>
      </div>
      <ul className="mt-6 grid gap-4 lg:gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {journeys.map((j) => (
          <JourneyCard key={j.id} j={j} t={t} locale={locale} />
        ))}
      </ul>
    </section>
  );
}

function RouteJourneysSkeleton() {
  return (
    <div aria-hidden className="container-page pt-12 lg:pt-16">
      <Bone className="h-8 w-56" />
      <JourneyGridSkeleton n={3} />
    </div>
  );
}
