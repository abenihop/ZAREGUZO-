import Link from "next/link";
import { BadgeCheck, CalendarDays, Plane, Star } from "lucide-react";
import type { Translator } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";
import type { Journey } from "@/lib/journeys";
import { formatDate, formatKg, formatMoney } from "@/lib/format";
import { cityLabelKey } from "@/lib/site";
import { TopTravellerBadge, TrustFacts } from "@/components/trust/TrustBadges";

export function cityName(t: Translator, name: string) {
  const k = cityLabelKey(name);
  return k ? t(k) : name;
}

export function Rating({ t, avg, count }: { t: Translator; avg: number | null; count: number }) {
  if (!avg || count === 0) {
    return <span className="badge-info">{t("journeys.card.newTraveller")}</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 text-sm text-ink-muted">
      <Star aria-hidden className="h-4 w-4 fill-accent-500 text-accent-500" />
      <span className="font-bold text-ink">{Number(avg).toFixed(1)}</span>
      <span>· {count === 1 ? t("journeys.card.oneReview") : t("journeys.card.reviews", { count })}</span>
    </span>
  );
}

/** Traveller card used on Live Journeys and route pages. */
export function JourneyCard({ j, t, locale, query = "" }: { j: Journey; t: Translator; locale: Locale; query?: string }) {
  const href = `/live-journeys/${j.id}${query}`;
  return (
    <li className="card p-4 sm:p-6 lift flex flex-col bg-white">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/travellers/${j.traveler_id}`} className="block truncate text-lg font-extrabold hover:text-brand-600 hover:underline">
            {j.traveller.display_name}
          </Link>
          <div className="mt-1">
            <Rating t={t} avg={j.traveller.avg_rating} count={j.traveller.review_count} />
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="badge-success">
            <BadgeCheck aria-hidden className="h-3.5 w-3.5" />
            {t("journeys.card.verified")}
          </span>
          {j.trust?.top_traveller && <TopTravellerBadge t={t} />}
        </div>
      </div>
      <div className="mt-3">
        <TrustFacts t={t} locale={locale} trust={j.trust} memberSince={j.traveller.member_since} compact />
      </div>

      <p className="mt-4 flex flex-wrap items-center gap-x-2 font-bold">
        <Plane aria-hidden className="h-4 w-4 text-brand-600" />
        {cityName(t, j.departure_city)} <span aria-hidden className="text-accent-500">→</span>
        <span className="sr-only">→</span> {cityName(t, j.destination_city)}
      </p>
      <p className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
        <CalendarDays aria-hidden className="h-4 w-4" />
        {formatDate(j.flight_date, locale)}
        {j.airline ? ` · ${j.airline}` : ""}
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-line bg-surface p-3 text-sm">
        <div>
          <dt className="text-ink-muted">{t("journeys.detail.space")}</dt>
          <dd className="font-bold">{t("journeys.card.kgLeft", { kg: formatKg(j.remaining_kg) })}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("journeys.detail.price")}</dt>
          <dd className="font-bold">{t("journeys.card.perKg", { price: formatMoney(j.price_per_kg, j.currency, locale) })}</dd>
        </div>
      </dl>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link href={href} className="btn-ghost justify-center px-3 text-sm">
          {t("journeys.card.details")}
        </Link>
        <Link href={`${href}#book`} className="btn-secondary border-brand-500 px-3 text-sm text-brand-700">
          {t("journeys.card.book")}
        </Link>
      </div>
    </li>
  );
}
