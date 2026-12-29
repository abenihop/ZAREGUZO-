import { IconBox } from "@/components/ui/IconBox";
import Link from "next/link";
import { ArrowRight, TrainFront } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";
import { cityLabelKey } from "@/lib/site";
import { Photo } from "@/components/ui/Photo";

const RAIL_CITIES = ["London", "Manchester", "Birmingham", "Glasgow"];

export async function RailCorridors() {
  const { t } = await getTranslations();
  const city = (name: string) => {
    const k = cityLabelKey(name);
    return k ? t(k) : name;
  };

  return (
    <section className="container-page py-12 lg:py-16" aria-labelledby="rail-title">
      <div data-reveal className="card grid gap-6 overflow-hidden p-6 hover:shadow-none sm:p-8 lg:grid-cols-2 lg:items-center">
        <div>
          <div className="relative -mx-6 -mt-6 mb-6 aspect-[16/7] bg-tint-blue sm:-mx-8 sm:-mt-8 lg:hidden">
            <Photo name="motionTraveller" sizes="100vw" />
          </div>
          <p className="text-sm font-bold uppercase tracking-wider text-accent-500">{t("home.rail.eyebrow")}</p>
          <h2 id="rail-title" className="mt-2 flex items-center gap-3 text-2xl font-extrabold sm:text-3xl">
            <IconBox icon={TrainFront} size="lg" />
            {t("home.rail.title")}
          </h2>
          <p className="mt-3 text-ink-muted">{t("home.rail.body")}</p>
          <div className="relative mt-6 hidden aspect-[16/7] overflow-hidden rounded-card bg-tint-blue lg:block">
            <Photo name="motionTraveller" sizes="45vw" />
          </div>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {RAIL_CITIES.map((c) => (
            <li key={c}>
              <Link
                href={`/live-journeys?from=${encodeURIComponent(c)}&to=${encodeURIComponent("London Heathrow")}`}
                className="flex min-h-12 items-center justify-between gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold transition-colors hover:border-brand-500"
              >
                <span>{city(c)}</span>
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  <ArrowRight aria-hidden className="h-4 w-4" /> {t("cities.heathrow")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
