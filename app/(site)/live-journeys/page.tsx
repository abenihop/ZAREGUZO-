import { withShare } from "@/lib/share-meta";
import { EmptyState } from "@/components/ui/EmptyState";
import { Bell, Plane } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import { Photo } from "@/components/ui/Photo";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";
import { searchJourneys } from "@/lib/journeys";
import { CITIES, citySuggestion } from "@/lib/site";
import { todayIso } from "@/lib/format";
import { JourneyCard, cityName } from "@/components/journeys/JourneyCard";
import { NearbyChips } from "@/components/journeys/NearbyChips";
import { suggestNearby } from "@/lib/nearby";
import { routeFor } from "@/lib/routes-data";
import { getCurrentUser } from "@/lib/auth/session";
import { CityRequestForm } from "@/components/city-requests/CityRequestForm";

export const metadata: Metadata = withShare("/live-journeys", {
  title: "Live Journeys",
  description: "ID-verified travellers flying to and from Addis Ababa: the UK, US, Canada, Europe, the Gulf, Africa and Asia, with space for your parcel.",
});

const WEIGHTS = [
  { kg: "", label: "journeys.filters.anyWeight" },
  { kg: "0.5", label: "postForm.sizes.documents" },
  { kg: "5", label: "postForm.sizes.small" },
  { kg: "10", label: "postForm.sizes.medium" },
  { kg: "23", label: "postForm.sizes.large" },
  { kg: "24", label: "postForm.sizes.xl" },
] as const;

const str = (v: string | string[] | undefined, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export default async function LiveJourneysPage({ searchParams }: PageProps<"/live-journeys">) {
  const sp = await searchParams;
  const from = str(sp.from);
  // "To" defaults to Addis Ababa; an explicit empty value means "anywhere".
  const to = sp.to === undefined ? "Addis Ababa" : str(sp.to);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(sp.date)) ? str(sp.date) : "";
  const kgNum = Number(str(sp.kg));
  const kg = Number.isFinite(kgNum) && kgNum > 0 && kgNum <= 100 ? kgNum : undefined;
  const item = /^[0-9a-f-]{36}$/i.test(str(sp.item)) ? str(sp.item) : "";

  const [{ t, locale }, journeys] = await Promise.all([getTranslations(), searchJourneys({ from, to, date, kg })]);
  // Nothing found: suggest nearby routes that do have travellers.
  const nearby = journeys.length === 0 ? await suggestNearby(from, to) : null;
  // A city we have no route for: offer "Request my city", pre-filled.
  const isAddis = (c: string) => c.toLowerCase() === "addis ababa";
  const unlisted =
    journeys.length > 0
      ? null
      : from && !isAddis(from) && (isAddis(to) || !to) && !routeFor(from, "Addis Ababa")
        ? { city: from, direction: "to" as const }
        : isAddis(from) && to && !isAddis(to) && !routeFor("Addis Ababa", to)
          ? { city: to, direction: "from" as const }
          : null;
  const me = unlisted ? await getCurrentUser().catch(() => null) : null;
  const emptyTitle =
    nearby?.city && nearby.exactCount === 0
      ? t(nearby.outbound ? "empty.liveJourneys.titleToCity" : "empty.liveJourneys.titleCity", { city: cityName(t, nearby.city) })
      : t("empty.liveJourneys.title");
  // Keep the chosen item when opening a journey, so booking can preselect it.
  const cardQuery = item ? `?item=${item}` : "";
  const weightValue = kg ? String(WEIGHTS.find((w) => w.kg && Number(w.kg) >= kg)?.kg ?? kg) : "";
  const alertHref = `/dashboard/alerts?${new URLSearchParams({ ...(from && { from }), ...(to && { to }), ...(date && { date }), ...(weightValue && { kg: weightValue }) })}`;
  const postItemHref = `/post/item?${new URLSearchParams({ ...(from && { from }), ...(to && { to }), ...(kg && { kg: String(kg) }) })}`;

  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="container-page py-10 lg:py-12">
          <div className="lg:grid lg:grid-cols-[1fr_360px] lg:items-center lg:gap-10">
            <div>
              <h1 className="text-3xl font-extrabold sm:text-4xl lg:text-5xl">{t("journeys.title")}</h1>
              <p className="mt-2 max-w-2xl text-lg text-ink-muted">{t("journeys.subtitle")}</p>
            </div>
            <div className="relative hidden aspect-[16/9] overflow-hidden rounded-[20px] bg-tint-blue lg:block">
              <Photo name="airportTraveller" priority sizes="360px" position="35% 40%" />
            </div>
          </div>

          <nav aria-label={t("journeys.direction.label")} className="mt-6 flex flex-wrap gap-2" data-testid="direction">
            {[
              { key: "toAddis", href: "/live-journeys", active: to.toLowerCase() === "addis ababa" && !from },
              { key: "fromAddis", href: `/live-journeys?${new URLSearchParams({ from: "Addis Ababa", to: "" })}`, active: from.toLowerCase() === "addis ababa" },
            ].map((d) => (
              <Link
                key={d.key}
                href={d.href}
                aria-current={d.active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${d.active ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white hover:border-brand-500 hover:text-brand-600"}`}
              >
                {t(`journeys.direction.${d.key as "toAddis" | "fromAddis"}`)}
              </Link>
            ))}
          </nav>
          <form method="get" action="/live-journeys" className="mt-4 grid gap-3 rounded-card border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
            {item && <input type="hidden" name="item" value={item} />}
            <div>
              <label htmlFor="f-from" className="field-label">
                {t("journeys.filters.from")}
              </label>
              <input id="f-from" name="from" list="f-cities" defaultValue={from} placeholder={t("postForm.fromPlaceholder")} className="field-input" />
            </div>
            <div>
              <label htmlFor="f-to" className="field-label">
                {t("journeys.filters.to")}
              </label>
              <input id="f-to" name="to" list="f-cities" defaultValue={to} className="field-input" />
            </div>
            <datalist id="f-cities">
              {CITIES.map((c) => (
                <option key={c.value} value={c.value}>{citySuggestion(c, t(c.label))}</option>
              ))}
            </datalist>
            <div>
              <label htmlFor="f-date" className="field-label">
                {t("journeys.filters.date")}
              </label>
              <input id="f-date" name="date" type="date" min={todayIso()} defaultValue={date} className="field-input" />
            </div>
            <div>
              <label htmlFor="f-kg" className="field-label">
                {t("journeys.filters.weight")}
              </label>
              <select id="f-kg" name="kg" defaultValue={weightValue} className="field-input">
                {WEIGHTS.map((w) => (
                  <option key={w.kg} value={w.kg}>
                    {t(w.label)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
              <button type="submit" className="btn-primary min-h-12 flex-1 lg:flex-none">
                {t("journeys.filters.search")}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="container-page py-10 lg:py-12" aria-live="polite">
        {item && <p className="mb-6 rounded-lg border border-success/30 bg-success-bg px-4 py-3 font-medium text-success">{t("journeys.itemBanner")}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold">{journeys.length === 1 ? t("journeys.countOne") : t("journeys.count", { count: journeys.length })}</p>
          {(from || to !== "Addis Ababa" || date || kg) && (
            <Link href={`/live-journeys${cardQuery}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
              {t("journeys.filters.reset")}
            </Link>
          )}
        </div>

        {journeys.length > 0 ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {journeys.map((j) => (
              <JourneyCard key={j.id} j={j} t={t} locale={locale} query={cardQuery} />
            ))}
          </ul>
        ) : (
          <EmptyState
            className="mt-6"
            icon={Plane}
            title={emptyTitle}
            body={t("empty.liveJourneys.subtitle")}
            cta={item ? undefined : { href: postItemHref, label: t("empty.liveJourneys.cta") }}
            secondary={{ href: "/post/trip", label: t("journeys.postTrip") }}
          >
            {nearby && (
              <NearbyChips
                t={t}
                chips={nearby.chips}
                label={t(nearby.nearby ? "empty.liveJourneys.tryNearby" : "empty.liveJourneys.tryBusiest")}
                extraQuery={item ? `&item=${item}` : ""}
                className="mt-5"
              />
            )}
          </EmptyState>
        )}
        {unlisted && (
          <CityRequestForm compact className="mx-auto mt-6 max-w-2xl" defaultCity={unlisted.city} defaultDirection={unlisted.direction} defaultEmail={me?.profile?.email ?? ""} />
        )}

        <div className="mt-8 flex flex-col gap-4 rounded-card border border-brand-500/30 bg-tint-blue p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-3 text-lg font-extrabold"><IconBox icon={Bell} tone="white" />{t("alerts.cta.title")}</h2>
            <p className="mt-1 max-w-xl text-ink-muted">{t("alerts.cta.body")}</p>
          </div>
          <Link href={alertHref} className="btn-primary w-full shrink-0 sm:w-auto">
            {t("alerts.cta.button")}
          </Link>
        </div>
      </section>
    </>
  );
}
