import { Award, CalendarDays, Clock, Package } from "lucide-react";
import type { Translator, MessageKey } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";
import { formatMonthYear } from "@/lib/format";
import type { TravellerTrust } from "@/lib/trust";

export function replyKey(minutes: number | null): MessageKey | null {
  if (minutes === null) return null;
  if (minutes <= 60) return "trust.replyHour";
  if (minutes <= 6 * 60) return "trust.replyHours";
  if (minutes <= 24 * 60) return "trust.replyDay";
  return "trust.replyDays";
}

export function deliveriesText(t: Translator, n: number) {
  return n === 0 ? t("trust.noDeliveries") : n === 1 ? t("trust.oneDelivery") : t("trust.deliveries", { n });
}

/** "Top traveller" pill: amber, with a short reason for screen readers and on hover. */
export function TopTravellerBadge({ t }: { t: Translator }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning-bg px-2.5 py-1 text-xs font-bold text-warning" title={t("trust.topHint")} data-testid="top-traveller">
      <Award aria-hidden className="h-3.5 w-3.5" /> {t("trust.top")}
      <span className="sr-only">: {t("trust.topHint")}</span>
    </span>
  );
}

/**
 * The traveller's track record in one small list: deliveries, reply time and
 * member since. `compact` is the stacked version for journey cards.
 */
export function TrustFacts({ t, locale, trust, memberSince, compact = false }: { t: Translator; locale: Locale; trust?: TravellerTrust; memberSince: string; compact?: boolean }) {
  const reply = replyKey(trust?.reply_minutes ?? null);
  const facts = [
    { Icon: Package, text: deliveriesText(t, trust?.deliveries_completed ?? 0), key: "deliveries" },
    ...(reply ? [{ Icon: Clock, text: t(reply), key: "reply" }] : []),
    { Icon: CalendarDays, text: t("trust.memberSince", { date: formatMonthYear(memberSince, locale) }), key: "since" },
  ];
  return (
    <ul aria-label={t("trust.label")} className={compact ? "flex flex-col gap-1 text-[13px] text-ink-muted" : "flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-muted"} data-testid="trust-facts">
      {facts.map(({ Icon, text, key }) => (
        <li key={key} className="flex items-center gap-1.5" data-fact={key}>
          <Icon aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.75} /> <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}
