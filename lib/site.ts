import type { MessageKey } from "@/lib/i18n/translate";
import type { CurrencyCode } from "@/types/database";

/** Company details and links used across the site. */
export const SITE = {
  name: "Zareguzo",
  legalName: "Zareguzo Ltd",
  email: "info@zareguzo.site",
  // ─────────────────────────────────────────────────────────────────────────
  // TODO_PLACEHOLDER: development-only company details. Replace every value
  // marked TODO_PLACEHOLDER with the real details before commercial launch.
  // Find them all with:  grep -rn TODO_PLACEHOLDER app components lib
  // ─────────────────────────────────────────────────────────────────────────
  /** TODO_PLACEHOLDER: Companies House number. */
  companyNumber: "12345678" as string | null,
  /** TODO_PLACEHOLDER: registered office address. */
  registeredOffice: "27 Old Gloucester Street, London, WC1N 3AX, United Kingdom" as string | null,
  /** TODO_PLACEHOLDER: ICO data protection registration number. */
  icoNumber: "ZB123456" as string | null,
  /** TODO_PLACEHOLDER: UK phone number, E.164 form for tel: links. */
  phone: "+442079460958" as string | null,
  /** TODO_PLACEHOLDER: UK phone number as displayed. */
  phoneDisplay: "+44 20 7946 0958" as string | null,
  /** TODO_PLACEHOLDER: confirm governing law with your solicitor. */
  governingLaw: "England and Wales",
  /** Date shown as "Last updated" on the legal pages. Change it whenever their text changes. */
  legalUpdated: "24 December 2026",
  /** TODO(content): add social profile URLs once the accounts exist. Empty = shown as "coming soon". */
  social: {
    instagram: "",
    tiktok: "",
    facebook: "",
    x: "",
    linkedin: "",
  },
  /**
   * £20 welcome credit. Off: nothing applies it yet, so the site must not promise it.
   * Switching it on shows the offer on the homepage, Pricing page and welcome email;
   * only do that once the team actually gives the credit (see docs/project-overview.md).
   */
  welcomeCreditActive: false as boolean,
  /** Set to false once real member reviews replace the examples on the homepage. */
  testimonialsAreExamples: true,
} as const;

/** "Zareguzo Ltd, registered in England & Wales (company number …), registered office …" */
export function companyLine() {
  return [
    `${SITE.legalName}, a company registered in ${SITE.governingLaw}`,
    SITE.companyNumber ? ` (company number ${SITE.companyNumber})` : "",
    SITE.registeredOffice ? `, registered office ${SITE.registeredOffice}` : "",
  ].join("");
}

/** The same company line in Amharic (registered details stay as registered). */
export function companyLineAm() {
  return [
    `${SITE.legalName}፣ በእንግሊዝና ዌልስ የተመዘገበ ኩባንያ`,
    SITE.companyNumber ? ` (የኩባንያ ቁጥር ${SITE.companyNumber})` : "",
    SITE.registeredOffice ? `፣ የተመዘገበ ቢሮ፦ ${SITE.registeredOffice}` : "",
  ].join("");
}

/** Last-updated date of the legal pages, in Amharic (Gregorian calendar). */
export const legalUpdatedAm = () => {
  const d = new Date(`${SITE.legalUpdated} UTC`);
  return Number.isNaN(d.getTime()) ? SITE.legalUpdated : new Intl.DateTimeFormat("am-ET", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
};

export type NavItem = { href: string; label: MessageKey };

/** Main navigation, in the order shown in the navbar and mobile drawer. */
export const MAIN_NAV: NavItem[] = [
  { href: "/how-it-works", label: "nav.howItWorks" },
  { href: "/live-journeys", label: "nav.liveJourneys" },
  { href: "/pricing", label: "nav.pricing" },
  { href: "/about", label: "nav.about" },
  { href: "/trust-safety", label: "nav.trustSafety" },
  { href: "/blog", label: "nav.blog" },
  { href: "/business", label: "nav.business" },
];

export const FOOTER_NAV: { title: MessageKey; items: NavItem[] }[] = [
  {
    title: "footer.explore",
    items: [
      { href: "/how-it-works", label: "nav.howItWorks" },
      { href: "/live-journeys", label: "nav.liveJourneys" },
      { href: "/pricing", label: "nav.pricing" },
      { href: "/about", label: "nav.about" },
      { href: "/business", label: "nav.business" },
      { href: "/blog", label: "nav.blog" },
    ],
  },
  {
    title: "footer.support",
    items: [
      { href: "/help", label: "footer.helpContact" },
      { href: "/hubs", label: "footer.hubs" },
      { href: "/trust-safety", label: "nav.trustSafety" },
      { href: "/trust-safety#prohibited-items", label: "footer.prohibitedItems" },
    ],
  },
  {
    title: "footer.legal",
    items: [
      { href: "/terms", label: "footer.terms" },
      { href: "/privacy", label: "footer.privacy" },
      { href: "/cookies", label: "footer.cookies" },
      { href: "/carrier-agreement", label: "footer.carrierAgreement" },
      { href: "/equality-diversity", label: "footer.equality" },
    ],
  },
];

export type CityRegion = "uk" | "northAmerica" | "europe" | "middleEast" | "africa" | "asia" | "thailand" | "ethiopia";

export type City = {
  value: string; // stored English name, as in trips.departure_city
  label: MessageKey;
  region: CityRegion;
  /** Default currency for trips departing from here. */
  currency: CurrencyCode;
  /** Extra text shown in the suggestion list, e.g. "DMV". */
  hint?: string;
};

/** Cities suggested in the forms and used by corridors and route pages. People can still type any other city. */
export const CITIES: City[] = [
  // United Kingdom
  { value: "London", label: "cities.london", region: "uk", currency: "GBP" },
  { value: "Manchester", label: "cities.manchester", region: "uk", currency: "GBP" },
  { value: "Birmingham", label: "cities.birmingham", region: "uk", currency: "GBP" },
  { value: "Leeds", label: "cities.leeds", region: "uk", currency: "GBP" },
  { value: "Glasgow", label: "cities.glasgow", region: "uk", currency: "GBP" },
  { value: "London Heathrow", label: "cities.heathrow", region: "uk", currency: "GBP" },
  // United States and Canada
  { value: "Washington DC", label: "cities.washingtonDc", region: "northAmerica", currency: "USD", hint: "DMV" },
  { value: "New York", label: "cities.newYork", region: "northAmerica", currency: "USD" },
  { value: "Atlanta", label: "cities.atlanta", region: "northAmerica", currency: "USD" },
  { value: "Los Angeles", label: "cities.losAngeles", region: "northAmerica", currency: "USD" },
  { value: "Seattle", label: "cities.seattle", region: "northAmerica", currency: "USD" },
  { value: "Toronto", label: "cities.toronto", region: "northAmerica", currency: "CAD" },
  // Europe
  { value: "Frankfurt", label: "cities.frankfurt", region: "europe", currency: "EUR" },
  { value: "Stockholm", label: "cities.stockholm", region: "europe", currency: "SEK" },
  { value: "Warsaw", label: "cities.warsaw", region: "europe", currency: "PLN" },
  { value: "Rome", label: "cities.rome", region: "europe", currency: "EUR" },
  { value: "Milan", label: "cities.milan", region: "europe", currency: "EUR" },
  // Gulf
  { value: "Dubai", label: "cities.dubai", region: "middleEast", currency: "AED" },
  { value: "Sharjah", label: "cities.sharjah", region: "middleEast", currency: "AED" },
  { value: "Abu Dhabi", label: "cities.abuDhabi", region: "middleEast", currency: "AED" },
  { value: "Riyadh", label: "cities.riyadh", region: "middleEast", currency: "SAR" },
  { value: "Jeddah", label: "cities.jeddah", region: "middleEast", currency: "SAR" },
  // Africa
  { value: "Johannesburg", label: "cities.johannesburg", region: "africa", currency: "ZAR" },
  // China
  { value: "Guangzhou", label: "cities.guangzhou", region: "asia", currency: "CNY" },
  { value: "Shanghai", label: "cities.shanghai", region: "asia", currency: "CNY" },
  { value: "Beijing", label: "cities.beijing", region: "asia", currency: "CNY" },
  { value: "Shenzhen", label: "cities.shenzhen", region: "asia", currency: "CNY" },
  // Thailand
  { value: "Bangkok", label: "cities.bangkok", region: "thailand", currency: "THB" },
  { value: "Phuket", label: "cities.phuket", region: "thailand", currency: "THB" },
  { value: "Chiang Mai", label: "cities.chiangMai", region: "thailand", currency: "THB" },
  // Destination
  { value: "Addis Ababa", label: "cities.addisAbaba", region: "ethiopia", currency: "ETB" },
];

export const cityByName = (city: string) => CITIES.find((c) => c.value.toLowerCase() === city.trim().toLowerCase());

/** Text shown for a city in suggestion lists: "Washington DC (DMV)". */
export const citySuggestion = (c: City, name: string) => (c.hint ? `${name} (${c.hint})` : name);

/** Default trip currency for a departure city: exact match, then partial ("washington" → USD), else GBP. */
export function currencyForCity(city: string): CurrencyCode {
  const c = city.trim().toLowerCase();
  const exact = cityByName(c);
  if (exact) return exact.currency;
  if (c.length < 3) return "GBP";
  return CITIES.find((x) => x.value.toLowerCase().includes(c) || c.includes(x.value.toLowerCase()))?.currency ?? "GBP";
}

export function cityLabelKey(city: string): MessageKey | null {
  return cityByName(city)?.label ?? null;
}

/** URL slug for route landing pages, e.g. "Washington DC" → "washington-dc". */
export function citySlug(city: string) {
  return city.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
