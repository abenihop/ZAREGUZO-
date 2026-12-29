import type { CurrencyCode } from "@/types/database";
import { CITIES } from "@/lib/site";
import { ROUTES, type RouteInfo } from "@/lib/routes-data";

/**
 * Typical per-kg ranges travellers charge (diaspora hand-carry estimates), used
 * for the live price hint on the post forms. Not Zareguzo prices.
 * TODO_PLACEHOLDER: review against real trip prices once there is enough data.
 */
const BY_CURRENCY: Partial<Record<CurrencyCode, [number, number]>> = {
  GBP: [12, 20],
  USD: [8, 15],
  CAD: [12, 22],
  EUR: [8, 15],
  SEK: [100, 180],
  PLN: [40, 70],
  AED: [25, 45],
  SAR: [25, 45],
  ZAR: [120, 220],
  CNY: [60, 110],
  THB: [250, 450],
};

/** Routes whose range differs from their currency's usual one. */
const BY_ROUTE: Record<string, [number, number]> = {
  "glasgow-to-addis-ababa": [15, 22],
  "los-angeles-to-addis-ababa": [10, 18],
  "seattle-to-addis-ababa": [10, 18],
  "manchester-to-london-heathrow": [8, 12],
  "birmingham-to-london-heathrow": [8, 12],
  "glasgow-to-london-heathrow": [12, 18],
};

export type PriceRange = { low: number; high: number; currency: CurrencyCode };

function rangeFor(r: RouteInfo): PriceRange {
  const { amount, currency } = r.priceFrom;
  const fixed = BY_ROUTE[r.slug] ?? (currency === "ETB" ? undefined : BY_CURRENCY[currency]);
  // Outbound (ETB): from the route's starting price to about 1.6x, rounded to 50.
  const [low, high] = fixed ?? [amount, Math.round((amount * 1.6) / 50) * 50];
  return { low, high, currency };
}

/** Turns what was typed (any case, English or Amharic name) into the stored English city name. */
export function resolveCity(input: string, amharicName: (labelKey: string) => string): string | null {
  const v = input.trim().toLowerCase();
  if (!v) return null;
  const c = CITIES.find((x) => x.value.toLowerCase() === v || amharicName(x.label).toLowerCase() === v);
  return c?.value ?? null;
}

/** The typical range for a route, or null when Zareguzo has no estimate for it. */
export function typicalRange(from: string | null, to: string | null): PriceRange | null {
  if (!from || !to) return null;
  const r = ROUTES.find((x) => x.from === from && x.to === to);
  return r ? rangeFor(r) : null;
}
