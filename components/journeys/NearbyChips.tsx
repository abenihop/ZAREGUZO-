import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Translator } from "@/lib/i18n/translate";
import type { NearbyChip } from "@/lib/nearby";
import { cityName } from "@/components/journeys/JourneyCard";

export function chipText(t: Translator, c: NearbyChip) {
  const city = cityName(t, c.city);
  if (c.outbound) {
    if (!c.count) return t("empty.liveJourneys.outboundChipLabelNoCount", { city });
    return t(c.count === 1 ? "empty.liveJourneys.outboundChipLabelOne" : "empty.liveJourneys.outboundChipLabel", { city, count: c.count });
  }
  if (!c.count) return t("empty.liveJourneys.chipLabelNoCount", { city });
  return t(c.count === 1 ? "empty.liveJourneys.chipLabelOne" : "empty.liveJourneys.chipLabel", { city, count: c.count });
}

/** One-tap filter chips: each opens Live Journeys for that route. */
export function NearbyChips({ t, chips, label, extraQuery = "", className = "" }: { t: Translator; chips: NearbyChip[]; label: string; extraQuery?: string; className?: string }) {
  if (!chips.length) return null;
  return (
    <div className={className} data-testid="nearby">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <ul className="mt-2 flex flex-wrap justify-center gap-2">
        {chips.map((c) => (
          <li key={c.city}>
            <Link
              href={`/live-journeys?${new URLSearchParams({ from: c.from, to: c.to })}${extraQuery}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-brand-500/40 bg-white px-4 py-2 text-sm font-semibold text-brand-700 hover:border-brand-500 hover:bg-brand-50"
              data-testid="nearby-chip"
            >
              {chipText(t, c)} <ArrowRight aria-hidden className="h-4 w-4 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
