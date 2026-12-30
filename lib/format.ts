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

/*
 * Every date and time on the site goes through these helpers, so English and
 * Amharic stay consistent: day before month, Gregorian calendar, 24-hour clock.
 *   formatDate          "Tue 29 Dec 2026"         / "ማክሰ፣ ዲሴም 29 2026"
 *   formatDateTime      "Tue 29 Dec, 23:41 UTC"   / "ማክሰ፣ ዲሴም 29 23:41 UTC"
 *   formatShortDateTime "29 Dec, 23:41"           (chat, in the reader's own time zone)
 *   formatLongDate      "29 December 2026"        (blog, legal pages)
 *   formatMonthYear     "December 2026"           (member since)
 *   formatRelative      "Just now", "5m ago", "3h ago", "2d ago", then "29 Dec"
 */

/** Date and time with the time zone, e.g. "Mon 28 Dec, 14:30 UTC". */
export function formatDateTime(iso: string, locale: Locale = "en", timeZone = "UTC") {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "short",
  }).format(new Date(iso));
}

/** "29 Dec, 23:41" with no zone name: in the browser's own time zone unless one is given. */
export function formatShortDateTime(iso: string, locale: Locale = "en", timeZone?: string) {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(iso));
}

/** "29 December 2026". Accepts a YYYY-MM-DD date or a full timestamp. */
export function formatLongDate(date: string, locale: Locale = "en") {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00Z` : date);
  if (Number.isNaN(d.getTime())) return date;
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

/** "December 2026". */
export function formatMonthYear(iso: string, locale: Locale = "en") {
  return new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
}

type RelativeT = (key: "notifications.timeJustNow" | "notifications.timeMinutes" | "notifications.timeHours" | "notifications.timeDays", vars?: Record<string, string>) => string;

/** "Just now" / "አሁን", "5m ago" / "ከ5 ደቂቃ በፊት", "3h ago", "2d ago"; older than a week shows the date. */
export function formatRelative(t: RelativeT, iso: string, locale: Locale = "en", now = Date.now()) {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return t("notifications.timeJustNow");
  if (mins < 60) return t("notifications.timeMinutes", { n: String(mins) });
  const hours = Math.round(mins / 60);
  if (hours < 24) return t("notifications.timeHours", { n: String(hours) });
  const days = Math.round(hours / 24);
  if (days < 7) return t("notifications.timeDays", { n: String(days) });
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso));
}
