import { AlertCircle, ArrowRight, CheckCircle2, Info } from "lucide-react";
import Link from "next/link";
import type { NextAction } from "@/lib/dashboard/next-action";
import { getTranslations } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";

/** One banner at the top of the dashboard: the single thing to do today. */
export async function NextActionBanner({ action, role }: { action: NextAction; role: "sender" | "traveler" }) {
  const { t } = await getTranslations();
  const k = (s: string) => `dashboard.next.${action.key}.${s}` as MessageKey;
  // Titles hold "one|other" forms.
  const [one, other] = t(k("title"), { n: action.n }).split("|");
  const title = action.n === 1 || !other ? one : other;
  const cta = action.key === "allClear" ? t(role === "traveler" ? "dashboard.next.allClear.ctaTraveler" : "dashboard.next.allClear.ctaSender") : t(k("cta"));
  const amber = action.tone === "amber";
  const Icon = amber ? AlertCircle : action.key === "allClear" ? CheckCircle2 : Info;
  return (
    <section
      aria-labelledby="next-action-title"
      data-testid="next-action"
      data-key={action.key}
      data-tone={action.tone}
      className={`mt-6 flex flex-col gap-4 rounded-card border p-4 sm:flex-row sm:items-center sm:p-5 ${amber ? "border-warning/40 bg-warning-bg" : "border-brand-500/30 bg-info-bg"}`}
    >
      <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] ${amber ? "bg-white text-warning" : "bg-white text-brand-600"}`}>
        <Icon aria-hidden className="h-6 w-6" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-xs font-bold uppercase tracking-wide ${amber ? "text-warning" : "text-info"}`}>{t("dashboard.next.label")}</p>
        <h2 id="next-action-title" className="mt-0.5 text-lg font-extrabold leading-snug">{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t(k("body"))}</p>
      </div>
      <Link href={action.href} className="btn-primary w-full shrink-0 px-5 sm:w-auto">
        {cta} <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    </section>
  );
}
