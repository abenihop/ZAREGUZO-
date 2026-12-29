import { IconBox } from "@/components/ui/IconBox";
import { Check, X, Plane } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";

export async function Comparison() {
  const { t } = await getTranslations();

  return (
    <section className="container-page py-12 lg:py-16" aria-labelledby="comparison-title">
      <p className="text-sm font-bold uppercase tracking-wider text-brand-600">{t("home.comparison.eyebrow")}</p>
      <h2 id="comparison-title" className="mt-2 text-2xl font-extrabold sm:text-3xl lg:text-4xl">
        {t("home.comparison.title")}
      </h2>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="card p-6" data-reveal>
          <h3 className="text-lg font-bold">{t("home.comparison.courierTitle")}</h3>
          <ul className="mt-4 space-y-3">
            {t.list("home.comparison.courier").map((line) => (
              <li key={line} className="flex gap-3">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger">
                  <X aria-hidden className="h-4 w-4" />
                </span>
                <span className="text-ink-muted">{line}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-card border-2 border-brand-500 bg-white p-6 shadow-card-hover">
          <h3 className="flex items-center gap-3 text-lg font-bold">
            <IconBox icon={Plane} />
            {t("home.comparison.zareguzoTitle")}
          </h3>
          <ul className="mt-4 space-y-3">
            {t.list("home.comparison.zareguzo").map((line) => (
              <li key={line} className="flex gap-3">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-bg text-success">
                  <Check aria-hidden className="h-4 w-4" />
                </span>
                <span className="font-medium">{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
