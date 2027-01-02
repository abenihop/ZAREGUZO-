import Link from "next/link";
import { BellRing, ChevronRight, ShieldCheck, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import type { Translator } from "@/lib/i18n/translate";

type Action = { href: string; label: string; testId?: string };

function ShortcutCard({ icon, title, text, actions, chips = false }: { icon: LucideIcon; title: string; text: string; actions: Action[]; chips?: boolean }) {
  return (
    <li className="card p-4 sm:p-6 lift flex flex-col bg-white">
      <div className="flex items-center gap-3">
        <IconBox icon={icon} />
        <h3 className="h3-card">{title}</h3>
      </div>
      <p className="mt-3 text-sm text-ink-muted">{text}</p>
      <div className={`mt-auto pt-4 ${chips ? "flex flex-wrap gap-2" : "flex flex-wrap gap-x-5"}`}>
        {actions.map((a) =>
          chips ? (
            <Link
              key={a.href}
              href={a.href}
              data-testid={a.testId}
              className="inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-brand-600 transition-colors hover:border-brand-500 hover:bg-tint-blue"
            >
              {a.label}
              <ChevronRight aria-hidden className="h-4 w-4" />
            </Link>
          ) : (
            <Link key={a.href} href={a.href} data-testid={a.testId} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">
              {a.label} <span aria-hidden>→</span>
            </Link>
          ),
        )}
      </div>
    </li>
  );
}

/** The dashboard's "Account & settings" cards: the same links as before, grouped. */
export function AccountShortcuts({ t }: { t: Translator }) {
  return (
    <section aria-labelledby="shortcuts-title" className="mt-12" data-testid="account-shortcuts">
      <h2 id="shortcuts-title" className="text-xs font-bold uppercase tracking-wider text-ink-muted">
        {t("dashboard.shortcuts.heading")}
      </h2>
      <ul className="mt-3 grid gap-4 lg:gap-6 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1.45fr]" data-reveal-stagger>
        <ShortcutCard
          icon={BellRing}
          title={t("dashboard.shortcuts.alertsTitle")}
          text={t("dashboard.shortcuts.alertsText")}
          actions={[{ href: "/dashboard/alerts", label: t("alerts.dashboardLink") }]}
        />
        <ShortcutCard
          icon={ShieldCheck}
          title={t("dashboard.shortcuts.accountTitle")}
          text={t("dashboard.shortcuts.accountText")}
          actions={[
            { href: "/dashboard/support", label: t("dashboard.shortcuts.supportLink") },
            { href: "/dashboard/account", label: t("account.dashboardLink") },
          ]}
        />
        <ShortcutCard
          icon={SlidersHorizontal}
          title={t("dashboard.shortcuts.prefsTitle")}
          text={t("dashboard.shortcuts.prefsText")}
          chips
          actions={[
            { href: "/dashboard/notifications#push", label: t("push.shortcut") },
            { href: "/dashboard/emails", label: t("dashboard.shortcuts.emailLink") },
            { href: "/dashboard/saved", label: t("dashboard.shortcuts.savedLink") },
            { href: "/dashboard/emails#texts", label: t("textSettings.dashboardLink") },
          ]}
        />
      </ul>
    </section>
  );
}
