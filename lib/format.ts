import type { Locale } from "@/lib/i18n/config";
import type { CurrencyCode } from "@/types/database";

const intlLocale = (locale: Locale) => (locale === "am" ? "am-ET" : "en-GB");

/** £, $ and € show as symbols; the rest as codes so they're never ambiguous ("CAD 120", not "$120"). */
const SYMBOL_CURRENCIES = new Set<CurrencyCode>(["GBP", "USD", "EUR", "CNY", "THB"]);

/** "£80", "$12.50", "€90", "CAD 120", "AED 40". Whole numbers drop the decimals. */
export function formatMoney(amount: number, currency: CurrencyCode, locale: Locale = "en") {
  const whole = Number.isInteger(Number(amount));
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    currencyDisplay: SYMBOL_CURRENCIES.has(currency) ? "narrowSymbol" : currency === "ETB" ? "symbol" : "code",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

/** A calendar date stored as YYYY-MM-DD, e.g. "Fri 9 Jan 2027". */
export function formatDate(date: string, locale: Locale = "en", withYear = true) {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}

/** Today's date as YYYY-MM-DD (UTC). */
export const todayIso = () => new Date().toISOString().slice(0, 10);

/** Trims "12.50" → 12.5, "3.00" → 3 for display. */
export const formatKg = (kg: number) => String(Number(kg));

/** Current time in ms. A plain helper so server components can read the clock per request. */
export const nowMs = () => Date.now();

/** Date and time with the time zone, e.g. "Mon 28 Dec, 14:30 UTC". */
export function formatDateTime(iso: string, locale: Locale = "en") {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(iso));
}
