"use client";
import { History } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage, useT } from "@/components/i18n/LanguageProvider";
import { cityName } from "@/components/journeys/JourneyCard";
import { formatMoney } from "@/lib/format";
import { resolveCity, typicalRange } from "@/lib/price-estimate";

export type RecentRoute = { from: string; to: string };
const LOCAL_KEY = "zg_recent_routes";
let loaded: Promise<RecentRoute[]> | null = null;

function readLocal(): RecentRoute[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((r) => typeof r?.from === "string" && typeof r?.to === "string") : [];
  } catch {
    return [];
  }
}

/** Remembers a route on this device too, so chips appear even before an account has posts. */
export function rememberRoute(from: string, to: string) {
  if (!from.trim() || !to.trim()) return;
  try {
    const list = [{ from: from.trim(), to: to.trim() }, ...readLocal().filter((r) => !(r.from.toLowerCase() === from.trim().toLowerCase() && r.to.toLowerCase() === to.trim().toLowerCase()))];
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    /* storage off: chips just come from the account */
  }
}

function useRecentRoutes(): RecentRoute[] {
  const [routes, setRoutes] = useState<RecentRoute[]>([]);
  useEffect(() => {
    loaded ??= fetch("/api/account/recent-routes")
      .then((r) => (r.ok ? r.json() : { routes: [] }))
      .then((d: { routes?: RecentRoute[] }) => d.routes ?? [])
      .catch(() => []);
    let live = true;
    loaded.then((server) => {
      if (!live) return;
      const all = [...server, ...readLocal()];
      const seen = new Set<string>();
      setRoutes(all.filter((r) => {
        const k = `${r.from}|${r.to}`.toLowerCase();
        return seen.has(k) ? false : (seen.add(k), true);
      }).slice(0, 3));
    });
    return () => {
      live = false;
    };
  }, []);
  return routes;
}

/** "Recent: London → Addis Ababa" one-tap chips. Fills From and To; both stay editable. */
export function RecentRouteChips({ onPick, className = "" }: { onPick: (r: RecentRoute) => void; className?: string }) {
  const t = useT();
  const routes = useRecentRoutes();
  if (routes.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} data-testid="recent-routes">
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink-muted">
        <History aria-hidden className="h-4 w-4" /> {t("post.recentCities")}
      </span>
      {routes.map((r) => (
        <button
          key={`${r.from}|${r.to}`}
          type="button"
          onClick={() => onPick(r)}
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink hover:border-brand-500 hover:text-brand-600"
        >
          {cityName(t, r.from)} → {cityName(t, r.to)}
        </button>
      ))}
    </div>
  );
}

/** One quiet line: the typical rate on the route, and a rough total once the weight is known. */
export function PriceEstimate({ from, to, kg, className = "" }: { from: string; to: string; kg?: number | null; className?: string }) {
  const t = useT();
  const { locale } = useLanguage();
  if (!from.trim() || !to.trim()) return null;
  const am = (key: string) => t(key as Parameters<typeof t>[0]);
  const range = typicalRange(resolveCity(from, am), resolveCity(to, am));
  const money = (n: number) => (range ? formatMoney(n, range.currency, locale) : "");
  let text: string;
  if (!range) text = t("post.priceEstimateNeutral");
  else {
    const r = `${money(range.low)}–${money(range.high)}`;
    text = kg && kg > 0
      ? t("post.priceEstimateTotal", { range: r, total: `${money(Math.round(range.low * kg))}–${money(Math.round(range.high * kg))}`, kg: String(Number(kg)) })
      : t("post.priceEstimateRange", { range: r });
  }
  return (
    <p className={`text-sm text-ink-muted ${className}`} aria-live="polite" data-testid="price-estimate">
      {text}
    </p>
  );
}
