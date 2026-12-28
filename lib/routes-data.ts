import type { CurrencyCode } from "@/types/database";

/**
 * Route landing pages: /routes/[from]-to-[to].
 * TODO(content): journey times are typical, and "from" prices are placeholders
 * until real pricing is agreed.
 */
export type RouteKind = "international" | "outbound" | "feeder";
export type RouteRegion = "uk" | "northAmerica" | "europe" | "middleEast" | "africa" | "asia" | "thailand" | "ukRail" | "fromAddis";

export type RouteInfo = {
  slug: string;
  from: string; // stored English city name, as used in trips.departure_city
  to: string;
  kind: RouteKind;
  region: RouteRegion;
  /** Typical door-to-door journey time in hours (flight, or train for feeders). */
  hours: number;
  /**
   * Typical starting price per kg, in the route's currency: diaspora hand-carry
   * estimates, not Zareguzo prices (travellers set their own).
   * TODO_PLACEHOLDER: review against real Zareguzo trip prices once there is enough data.
   */
  priceFrom: { amount: number; currency: CurrencyCode };
  /**
   * True only where Ethiopian Airlines flies direct between this city and Addis Ababa.
   * The route page then says so. Check against the airline's current schedule
   * before switching a route on or off.
   */
  directFlight: boolean;
  /** For cities without a direct flight: the hub travellers connect through (e.g. Bangkok). */
  connectsVia?: string;
  related: string[];
};

const slugOf = (from: string, to: string) =>
  `${from}-to-${to}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ADDIS = "Addis Ababa";
const OUTBOUND_TO = ["London", "Manchester", "Washington DC", "New York", "Toronto", "Frankfurt", "Stockholm", "Dubai", "Riyadh", "Johannesburg", "Guangzhou", "Bangkok"];
const LHR = "London Heathrow";

type Def = {
  from: string;
  to?: string;
  region: RouteRegion;
  hours: number;
  price: [number, CurrencyCode];
  direct?: boolean;
  via?: string;
  /** Departure cities of related routes to Addis Ababa, or [from, to] pairs. */
  related: (string | [string, string])[];
};


function route(d: Def): RouteInfo {
  const to = d.to ?? ADDIS;
  // Inbound pages for cities with an outbound page also link back to it.
  const back = to === ADDIS && OUTBOUND_TO.includes(d.from) ? [slugOf(ADDIS, d.from)] : [];
  return {
    slug: slugOf(d.from, to),
    from: d.from,
    to,
    kind: d.from === ADDIS ? "outbound" : to === ADDIS ? "international" : "feeder",
    region: d.region,
    hours: d.hours,
    priceFrom: { amount: d.price[0], currency: d.price[1] },
    directFlight: d.direct ?? false,
    ...(d.via ? { connectsVia: d.via } : {}),
    related: [...back, ...d.related.map((r) => (typeof r === "string" ? slugOf(r, ADDIS) : slugOf(r[0], r[1])))],
  };
}

/** Outbound from Addis Ababa, priced in ETB. Related: the inbound route back, then other outbound routes. */
const OUT = OUTBOUND_TO;
const outRoute = (to: string, hours: number, etb: number, direct: boolean, near: string[]) =>
  route({
    from: ADDIS,
    to,
    region: "fromAddis",
    hours,
    price: [etb, "ETB"],
    direct,
    related: [to, ...near.filter((c) => OUT.includes(c) && c !== to).map((c) => [ADDIS, c] as [string, string])],
  });

const US = ["Washington DC", "New York", "Atlanta", "Los Angeles", "Seattle"];
const others = (list: string[], self: string) => list.filter((c) => c !== self);

const usRoute = (from: string, hours: number, direct: boolean) =>
  route({ from, region: "northAmerica", hours, price: [from === "Los Angeles" || from === "Seattle" ? 12 : 10, "USD"], direct, related: [...others(US, from), "Toronto", "London"] });

export const ROUTES: RouteInfo[] = [
  // United Kingdom
  route({ from: "London", region: "uk", hours: 7, price: [15, "GBP"], direct: true, related: ["Manchester", "Birmingham", "Glasgow", "Frankfurt", "Stockholm", "Washington DC", "Guangzhou"] }),
  route({ from: "Manchester", region: "uk", hours: 10, price: [15, "GBP"], related: ["London", "Birmingham", "Glasgow", ["Manchester", LHR]] }),
  route({ from: "Birmingham", region: "uk", hours: 10, price: [15, "GBP"], related: ["London", "Manchester", "Glasgow", ["Birmingham", LHR]] }),
  route({ from: "Glasgow", region: "uk", hours: 11, price: [18, "GBP"], related: ["London", "Manchester", "Birmingham", ["Glasgow", LHR]] }),
  // United States and Canada (Los Angeles and Seattle connect via another gateway)
  usRoute("Washington DC", 13, true),
  usRoute("New York", 13, true),
  usRoute("Atlanta", 15, true),
  usRoute("Los Angeles", 20, false),
  usRoute("Seattle", 20, false),
  route({ from: "Toronto", region: "northAmerica", hours: 13, price: [15, "CAD"], direct: true, related: [...US, "London"] }),
  // Europe
  route({ from: "Frankfurt", region: "europe", hours: 7, price: [10, "EUR"], direct: true, related: ["Rome", "Milan", "Stockholm", "Warsaw", "London"] }),
  route({ from: "Stockholm", region: "europe", hours: 9, price: [120, "SEK"], direct: true, related: ["Frankfurt", "Warsaw", "Rome", "London"] }),
  route({ from: "Warsaw", region: "europe", hours: 10, price: [45, "PLN"], related: ["Frankfurt", "Stockholm", "Milan", "London"] }),
  route({ from: "Rome", region: "europe", hours: 7, price: [10, "EUR"], direct: true, related: ["Milan", "Frankfurt", "Stockholm", "London"] }),
  route({ from: "Milan", region: "europe", hours: 7, price: [10, "EUR"], direct: true, related: ["Rome", "Frankfurt", "Warsaw", "London"] }),
  // Gulf
  route({ from: "Dubai", region: "middleEast", hours: 4, price: [35, "AED"], direct: true, related: ["Riyadh", "Jeddah", "London", "Guangzhou"] }),
  route({ from: "Riyadh", region: "middleEast", hours: 3, price: [35, "SAR"], direct: true, related: ["Dubai", "Jeddah", "Johannesburg"] }),
  route({ from: "Jeddah", region: "middleEast", hours: 2.5, price: [35, "SAR"], direct: true, related: ["Dubai", "Riyadh", "Johannesburg"] }),
  // Africa
  route({ from: "Johannesburg", region: "africa", hours: 5.5, price: [180, "ZAR"], direct: true, related: ["Dubai", "Riyadh", "Jeddah", "London"] }),
  // China (Shenzhen travellers usually fly from Guangzhou, about an hour away)
  route({ from: "Guangzhou", region: "asia", hours: 12, price: [80, "CNY"], direct: true, related: ["Shanghai", "Beijing", "Shenzhen", "Bangkok", "Dubai", "London"] }),
  route({ from: "Shanghai", region: "asia", hours: 11, price: [80, "CNY"], direct: true, related: ["Guangzhou", "Beijing", "Shenzhen", "Bangkok", "Dubai", "London"] }),
  route({ from: "Beijing", region: "asia", hours: 12, price: [80, "CNY"], direct: true, related: ["Guangzhou", "Shanghai", "Shenzhen", "Dubai", "London"] }),
  route({ from: "Shenzhen", region: "asia", hours: 14, price: [80, "CNY"], related: ["Guangzhou", "Shanghai", "Beijing", "Dubai", "London"] }),
  // Thailand (Phuket and Chiang Mai travellers connect in Bangkok)
  route({ from: "Bangkok", region: "thailand", hours: 9, price: [350, "THB"], direct: true, related: ["Phuket", "Chiang Mai", "Guangzhou", "Shanghai", "Dubai", "London"] }),
  route({ from: "Phuket", region: "thailand", hours: 12, price: [350, "THB"], via: "Bangkok", related: ["Bangkok", "Chiang Mai", "Guangzhou", "Dubai", "London"] }),
  route({ from: "Chiang Mai", region: "thailand", hours: 12, price: [350, "THB"], via: "Bangkok", related: ["Bangkok", "Phuket", "Shanghai", "Dubai", "London"] }),
  // Outbound: Addis Ababa to the world (TODO_PLACEHOLDER: ETB starting prices are estimates)
  outRoute("London", 7, 900, true, ["Manchester", "Frankfurt", "Stockholm", "Washington DC"]),
  outRoute("Manchester", 10, 950, false, ["London", "Frankfurt", "Stockholm"]),
  outRoute("Washington DC", 13, 1000, true, ["New York", "Toronto", "London"]),
  outRoute("New York", 13, 1000, true, ["Washington DC", "Toronto", "London"]),
  outRoute("Toronto", 13, 1000, true, ["Washington DC", "New York", "London"]),
  outRoute("Frankfurt", 7, 800, true, ["Stockholm", "London", "Manchester"]),
  outRoute("Stockholm", 9, 800, true, ["Frankfurt", "London", "Manchester"]),
  outRoute("Dubai", 4, 450, true, ["Riyadh", "Johannesburg", "Guangzhou"]),
  outRoute("Riyadh", 3, 450, true, ["Dubai", "Johannesburg", "London"]),
  outRoute("Johannesburg", 5.5, 600, true, ["Dubai", "Riyadh", "London"]),
  outRoute("Guangzhou", 12, 900, true, ["Bangkok", "Dubai", "London"]),
  outRoute("Bangkok", 9, 800, true, ["Guangzhou", "Dubai", "London"]),
  // UK rail feeders to Heathrow
  route({ from: "Manchester", to: LHR, region: "ukRail", hours: 2.5, price: [10, "GBP"], related: ["Manchester", ["Birmingham", LHR], ["Glasgow", LHR], "London"] }),
  route({ from: "Birmingham", to: LHR, region: "ukRail", hours: 1.5, price: [10, "GBP"], related: ["Birmingham", ["Manchester", LHR], ["Glasgow", LHR], "London"] }),
  route({ from: "Glasgow", to: LHR, region: "ukRail", hours: 5, price: [15, "GBP"], related: ["Glasgow", ["Manchester", LHR], ["Birmingham", LHR], "London"] }),
];

export const ROUTE_REGIONS: RouteRegion[] = ["uk", "northAmerica", "europe", "middleEast", "africa", "asia", "thailand", "ukRail", "fromAddis"];

export const routeBySlug = (slug: string) => ROUTES.find((r) => r.slug === slug);
export const routeHref = (r: Pick<RouteInfo, "slug">) => `/routes/${r.slug}`;
export const routeFor = (from: string, to: string) => routeBySlug(slugOf(from, to));
