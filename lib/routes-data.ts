import type { CurrencyCode } from "@/types/database";

/**
 * Route landing pages: /routes/[from]-to-[to].
 * TODO(content): journey times are typical, and "from" prices are placeholders
 * until real pricing is agreed.
 */
export type RouteKind = "international" | "feeder";

export type RouteInfo = {
  slug: string;
  from: string; // stored English city name, as used in trips.departure_city
  to: string;
  kind: RouteKind;
  /** Typical door-to-door journey time in hours (flight, or train for feeders). */
  hours: number;
  priceFrom: { amount: number; currency: CurrencyCode };
  related: string[];
};

const slugOf = (from: string, to: string) =>
  `${from}-to-${to}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function route(from: string, to: string, kind: RouteKind, hours: number, amount: number, currency: CurrencyCode, related: [string, string][]): RouteInfo {
  return { slug: slugOf(from, to), from, to, kind, hours, priceFrom: { amount, currency }, related: related.map(([f, t]) => slugOf(f, t)) };
}

const ADDIS = "Addis Ababa";
const LHR = "London Heathrow";

export const ROUTES: RouteInfo[] = [
  route("London", ADDIS, "international", 7, 80, "GBP", [["Manchester", ADDIS], ["Birmingham", ADDIS], ["Glasgow", ADDIS], ["Manchester", LHR]]),
  route("Manchester", ADDIS, "international", 10, 80, "GBP", [["London", ADDIS], ["Manchester", LHR], ["Birmingham", ADDIS], ["Glasgow", ADDIS]]),
  route("Birmingham", ADDIS, "international", 10, 80, "GBP", [["London", ADDIS], ["Birmingham", LHR], ["Manchester", ADDIS], ["Glasgow", ADDIS]]),
  route("Glasgow", ADDIS, "international", 11, 80, "GBP", [["London", ADDIS], ["Glasgow", LHR], ["Manchester", ADDIS], ["Birmingham", ADDIS]]),
  route("Washington DC", ADDIS, "international", 13, 100, "USD", [["London", ADDIS], ["Dubai", ADDIS]]),
  route("Dubai", ADDIS, "international", 4, 370, "AED", [["London", ADDIS], ["Washington DC", ADDIS]]),
  // UK feeder routes: rail travellers bring parcels to Heathrow for the evening flight.
  route("Manchester", LHR, "feeder", 2.5, 25, "GBP", [["Manchester", ADDIS], ["Birmingham", LHR], ["Glasgow", LHR], ["London", ADDIS]]),
  route("Birmingham", LHR, "feeder", 1.5, 25, "GBP", [["Birmingham", ADDIS], ["Manchester", LHR], ["Glasgow", LHR], ["London", ADDIS]]),
  route("Glasgow", LHR, "feeder", 5, 35, "GBP", [["Glasgow", ADDIS], ["Manchester", LHR], ["Birmingham", LHR], ["London", ADDIS]]),
];

export const routeBySlug = (slug: string) => ROUTES.find((r) => r.slug === slug);
export const routeHref = (r: Pick<RouteInfo, "slug">) => `/routes/${r.slug}`;
export const routeFor = (from: string, to: string) => routeBySlug(slugOf(from, to));
