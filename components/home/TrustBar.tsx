import { ChevronRight, MapPinned, ShieldCheck, BadgeCheck } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";

const STEPS = ["post", "match", "handoff", "deliver"] as const;
const BULLET_ICONS = [BadgeCheck, ShieldCheck, MapPinned];

export async function TrustBar() {
  const { t } = await getTranslations();
  const bullets = t.list("home.trust.bullets");

  return (
    <section aria-label={t("howItWorks.title")} className="border-y border-line bg-white">
      <div className="container-page flex flex-col gap-5 py-6 lg:flex-row lg:items-center lg:justify-between">
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm font-bold">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-1">
              <span className="rounded-full bg-brand-50 px-3 py-1.5 text-brand-700">{t(`home.trust.steps.${step}`)}</span>
              {i < STEPS.length - 1 && <ChevronRight aria-hidden className="h-4 w-4 text-ink-muted" />}
            </li>
          ))}
        </ol>
        <ul className="flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6">
          {bullets.map((b, i) => {
            const Icon = BULLET_ICONS[i] ?? BadgeCheck;
            return (
              <li key={b} className="flex items-center gap-2">
                <Icon aria-hidden className="h-5 w-5 shrink-0 text-success" />
                {b}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
