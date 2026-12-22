import type { MessageKey } from "@/lib/i18n/translate";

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
  legalUpdated: "22 December 2026",
  /** TODO(content): add social profile URLs once the accounts exist. Empty = shown as "coming soon". */
  social: {
    instagram: "",
    tiktok: "",
    facebook: "",
    x: "",
    linkedin: "",
  },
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

/** Cities used by the forms and corridors (value = stored English name). */
export const CITIES: { value: string; label: MessageKey }[] = [
  { value: "London", label: "cities.london" },
  { value: "Manchester", label: "cities.manchester" },
  { value: "Birmingham", label: "cities.birmingham" },
  { value: "Leeds", label: "cities.leeds" },
  { value: "Glasgow", label: "cities.glasgow" },
  { value: "Washington DC", label: "cities.washingtonDc" },
  { value: "Dubai", label: "cities.dubai" },
  { value: "London Heathrow", label: "cities.heathrow" },
  { value: "Addis Ababa", label: "cities.addisAbaba" },
];

export function cityLabelKey(city: string): MessageKey | null {
  return CITIES.find((c) => c.value.toLowerCase() === city.toLowerCase())?.label ?? null;
}

/** URL slug for route landing pages, e.g. "Washington DC" → "washington-dc". */
export function citySlug(city: string) {
  return city.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
