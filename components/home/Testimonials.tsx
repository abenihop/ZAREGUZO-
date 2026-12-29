import { Star, ShieldCheck } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";
import { cityLabelKey, SITE } from "@/lib/site";

// TODO(content): replace with real, verifiable member reviews before launch
// (UK law prohibits fake or invented consumer reviews), then set
// SITE.testimonialsAreExamples = false.
const ITEMS = [
  { key: "dawit", name: "Dawit T.", from: "London" },
  { key: "kalkidan", name: "Kalkidan O.", from: "Washington DC" },
  { key: "yonas", name: "Yonas R.", from: "Dubai" },
] as const;

export async function Testimonials() {
  const { t } = await getTranslations();
  const city = (name: string) => {
    const k = cityLabelKey(name);
    return k ? t(k) : name;
  };

  return (
    <section className="bg-surface" aria-labelledby="testimonials-title">
      <div className="container-page py-12 lg:py-16">
        <h2 id="testimonials-title" className="text-2xl font-extrabold sm:text-3xl lg:text-4xl">
          {t("home.testimonials.title")}
        </h2>
        {SITE.testimonialsAreExamples && <p className="mt-2 text-sm text-ink-muted">{t("home.testimonials.sampleNote")}</p>}

        <ul className="mt-8 grid gap-4 md:grid-cols-3" data-reveal-stagger>
          {ITEMS.map((item) => (
            <li key={item.key}>
              <figure className="card flex h-full flex-col bg-white p-6">
                <div className="flex gap-0.5 text-accent-500" aria-label="5 / 5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} aria-hidden className="h-5 w-5 fill-current" />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-ink">“{t(`home.testimonials.items.${item.key}`)}”</blockquote>
                <figcaption className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="block font-bold">{item.name}</span>
                    <span className="text-sm text-ink-muted">
                      {city(item.from)} → {t("cities.addisAbaba")}
                    </span>
                  </span>
                  <span className="badge-success inline-flex items-center gap-1"><ShieldCheck aria-hidden className="h-3.5 w-3.5" strokeWidth={2} />{t("home.testimonials.escrowPill")}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
