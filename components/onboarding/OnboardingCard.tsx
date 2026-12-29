import { Check } from "lucide-react";
import Link from "next/link";
import type { Translator } from "@/lib/i18n/translate";
import { HideOnboarding } from "@/components/onboarding/HideOnboarding";

export const ONBOARDING_COOKIE = "zg_onboarding_hidden";

type Step = { title: string; helper: string; cta: string; href: string; done: boolean };

/** "Get started" checklist for new senders and travellers. Hidden once all 3 steps are done or after "Hide". */
export function OnboardingCard({ t, role, kycApproved, posted, delivered }: { t: Translator; role: "sender" | "traveler"; kycApproved: boolean; posted: boolean; delivered: boolean }) {
  const traveller = role === "traveler";
  const steps: Step[] = [
    { title: t("onboarding.step1.title"), helper: t("onboarding.step1.helper"), cta: t("onboarding.step1.cta"), href: "/dashboard/kyc", done: kycApproved },
    {
      title: t(traveller ? "onboarding.step2.traveller.title" : "onboarding.step2.sender.title"),
      helper: t(traveller ? "onboarding.step2.traveller.helper" : "onboarding.step2.sender.helper"),
      cta: t("onboarding.step2.cta"),
      href: traveller ? "/post/trip" : "/post/item",
      done: posted,
    },
    { title: t("onboarding.step3.title"), helper: t("onboarding.step3.helper"), cta: t("onboarding.step3.cta"), href: "#bookings", done: delivered },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  const next = steps.findIndex((s) => !s.done);

  return (
    <section aria-labelledby="onboarding-title" data-testid="onboarding" className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="onboarding-title" className="text-lg font-extrabold sm:text-xl">{t("onboarding.title")}</h2>
          <p className="mt-1 text-ink-muted">{t("onboarding.subtitle")}</p>
        </div>
        <HideOnboarding label={t("onboarding.hide")} />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={done} aria-label={t("onboarding.progress", { done })}>
          <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${(done / 3) * 100}%` }} />
        </div>
        <p className="shrink-0 text-sm font-semibold text-ink-muted" data-testid="onboarding-progress">{t("onboarding.progress", { done })}</p>
      </div>

      <ol className="mt-4 grid gap-3 lg:grid-cols-3">
        {steps.map((s, i) => {
          const active = i === next;
          return (
            <li
              key={i}
              data-state={s.done ? "done" : active ? "next" : "todo"}
              className={`flex gap-3 rounded-card border bg-white p-4 ${active ? "border-brand-500 ring-1 ring-brand-500" : "border-line"}`}
            >
              <span
                aria-hidden
                className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${s.done ? "border-success bg-success text-white" : active ? "border-brand-500 text-brand-600" : "border-line text-ink-muted"}`}
              >
                {s.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span className="text-xs font-bold">{i + 1}</span>}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`font-bold ${s.done ? "text-ink-muted line-through decoration-1" : "text-ink"}`}>
                  <span className="sr-only">{s.done ? "✓ " : ""}</span>
                  {s.title}
                </p>
                <p className="mt-0.5 text-sm text-ink-muted">{s.helper}</p>
                {active && (
                  <Link href={s.href} className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">
                    {s.cta}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
