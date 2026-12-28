import { Users } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";
import { availabilityFor, getCorridorAvailability, HOME_CORRIDORS, type Tint } from "@/lib/corridors";
import { cityLabelKey } from "@/lib/site";
import type { Locale } from "@/lib/i18n/config";

const TINTS: Record<Tint, string> = {
  blue: "bg-tint-blue",
  green: "bg-tint-green",
  purple: "bg-tint-purple",
  cyan: "bg-tint-cyan",
  yellow: "bg-tint-yellow",
  orange: "bg-tint-orange",
};

function dayLabel(date: string, locale: Locale, labels: { today: string; tomorrow: string }) {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(today.getUTCDate() + 1);
  if (date === todayStr) return labels.today;
  if (date === tomorrow.toISOString().slice(0, 10)) return labels.tomorrow;
  return new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export async function ActiveCorridors() {
  const [{ t, locale }, availability] = await Promise.all([getTranslations(), getCorridorAvailability()]);
  const city = (name: string) => {
    const k = cityLabelKey(name);
    return k ? t(k) : name;
  };

  return (
    <section className="bg-surface" aria-labelledby="corridors-title">
      <div className="container-page py-12 lg:py-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="corridors-title" className="inline-flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <span aria-hidden className="h-3 w-3 rounded-full bg-success" />
            {t("home.corridors.title")}
          </h2>
          <Link href="/routes" className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">
            {t("cta.viewAll")}
          </Link>
        </div>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HOME_CORRIDORS.map((c) => {
            const a = availabilityFor(availability, c);
            const travellers =
              a.travellers === 0
                ? t("home.corridors.noTravellers")
                : a.travellers === 1
                  ? t("home.corridors.travellerAvailable")
                  : t("home.corridors.travellersAvailable", { count: a.travellers });
            const when = a.nextDate ? dayLabel(a.nextDate, locale, { today: t("home.corridors.today"), tomorrow: t("home.corridors.tomorrow") }) : null;
            const isLiveToday = when === t("home.corridors.today");

            return (
              <li key={`${c.from}-${c.to}`} className={`flex flex-col rounded-card border border-line p-5 transition-shadow hover:shadow-card-hover ${TINTS[c.tint]}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-ink ring-1 ring-line">{t(c.badge)}</span>
                  {when && (
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${isLiveToday ? "bg-success-bg text-success" : "bg-warning-bg text-warning"}`}>
                      {isLiveToday && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success" />}
                      {isLiveToday ? `${t("home.corridors.live")} · ${when}` : when}
                    </span>
                  )}
                </div>
                <p className="mt-4 text-lg font-extrabold">
                  {city(c.from)} <span aria-hidden className="text-accent-500">→</span>
                  <span className="sr-only"> → </span> {city(c.to)}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
                  <Users aria-hidden className="h-4 w-4" strokeWidth={1.75} />
                  {travellers}
                </p>
                <Link href={c.href} className="mt-4 inline-flex min-h-11 items-center self-start font-bold text-brand-600 hover:underline">
                  {t("cta.book")}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
