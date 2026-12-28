import type { CurrencyCode } from "@/types/database";

/**
 * Route landing pages: /routes/[from]-to-[to].
 * TODO(content): journey times are typical, and "from" prices are placeholders
 * until real pricing is agreed.
 */
export type RouteKind = "international" | "feeder";
export type RouteRegion = "uk" | "northAmerica" | "europe" | "middleEast" | "africa" | "asia" | "thailand" | "ukRail";

export type RouteInfo = {
  slug: string;
  from: string; // stored English city name, as used in trips.departure_city
  to: string;
  kind: RouteKind;
  region: RouteRegion;
  /** Typical door-to-door journey time in hours (flight, or train for feeders). */
  hours: number;
  priceFrom: { amount: number; currency: CurrencyCode };
  /** Typical traveller price range per kg, in the route's currency (estimates for the Pricing page). */
  perKg: [number, number];
  /**
   * True only where Ethiopian Airlines flies direct from this city to Addis Ababa.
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

// Typical per-kg ranges from diaspora hand-carry listings, by route slug.
// TODO_PLACEHOLDER: review against real Zareguzo trip prices once there is enough data.
const PER_KG: Record<string, [number, number]> = {
  "london-to-addis-ababa": [12, 20], "manchester-to-addis-ababa": [12, 20], "birmingham-to-addis-ababa": [12, 20], "glasgow-to-addis-ababa": [15, 22],
  "washington-dc-to-addis-ababa": [8, 15], "new-york-to-addis-ababa": [8, 15], "atlanta-to-addis-ababa": [8, 15],
  "los-angeles-to-addis-ababa": [10, 18], "seattle-to-addis-ababa": [10, 18], "toronto-to-addis-ababa": [12, 22],
  "frankfurt-to-addis-ababa": [8, 15], "stockholm-to-addis-ababa": [100, 180], "warsaw-to-addis-ababa": [40, 70],
  "rome-to-addis-ababa": [8, 15], "milan-to-addis-ababa": [8, 15],
  "dubai-to-addis-ababa": [25, 45], "riyadh-to-addis-ababa": [25, 45], "jeddah-to-addis-ababa": [25, 45], "johannesburg-to-addis-ababa": [120, 220],
  "guangzhou-to-addis-ababa": [60, 110], "shanghai-to-addis-ababa": [60, 110], "beijing-to-addis-ababa": [60, 110], "shenzhen-to-addis-ababa": [60, 110],
  "bangkok-to-addis-ababa": [250, 450], "phuket-to-addis-ababa": [250, 450], "chiang-mai-to-addis-ababa": [250, 450],
  "manchester-to-london-heathrow": [8, 12], "birmingham-to-london-heathrow": [8, 12], "glasgow-to-london-heathrow": [12, 18],
};

function route(d: Def): RouteInfo {
  const to = d.to ?? ADDIS;
  return {
    slug: slugOf(d.from, to),
    from: d.from,
    to,
    kind: to === ADDIS ? "international" : "feeder",
    region: d.region,
    hours: d.hours,
    priceFrom: { amount: d.price[0], currency: d.price[1] },
    perKg: PER_KG[slugOf(d.from, to)] ?? [0, 0],
    directFlight: d.direct ?? false,
    ...(d.via ? { connectsVia: d.via } : {}),
    related: d.related.map((r) => (typeof r === "string" ? slugOf(r, ADDIS) : slugOf(r[0], r[1]))),
  };
}

const US = ["Washington DC", "New York", "Atlanta", "Los Angeles", "Seattle"];
const others = (list: string[], self: string) => list.filter((c) => c !== self);

const usRoute = (from: string, hours: number, direct: boolean) =>
  route({ from, region: "northAmerica", hours, price: [100, "USD"], direct, related: [...others(US, from), "Toronto", "London"] });

export const ROUTES: RouteInfo[] = [
  // United Kingdom
  route({ from: "London", region: "uk", hours: 7, price: [80, "GBP"], direct: true, related: ["Manchester", "Birmingham", "Glasgow", "Frankfurt", "Stockholm", "Washington DC", "Guangzhou"] }),
  route({ from: "Manchester", region: "uk", hours: 10, price: [80, "GBP"], related: ["London", "Birmingham", "Glasgow", ["Manchester", LHR]] }),
  route({ from: "Birmingham", region: "uk", hours: 10, price: [80, "GBP"], related: ["London", "Manchester", "Glasgow", ["Birmingham", LHR]] }),
  route({ from: "Glasgow", region: "uk", hours: 11, price: [80, "GBP"], related: ["London", "Manchester", "Birmingham", ["Glasgow", LHR]] }),
  // United States and Canada (Los Angeles and Seattle connect via another gateway)
  usRoute("Washington DC", 13, true),
  usRoute("New York", 13, true),
  usRoute("Atlanta", 15, true),
  usRoute("Los Angeles", 20, false),
  usRoute("Seattle", 20, false),
  route({ from: "Toronto", region: "northAmerica", hours: 13, price: [120, "CAD"], direct: true, related: [...US, "London"] }),
  // Europe
  route({ from: "Frankfurt", region: "europe", hours: 7, price: [90, "EUR"], direct: true, related: ["Rome", "Milan", "Stockholm", "Warsaw", "London"] }),
  route({ from: "Stockholm", region: "europe", hours: 9, price: [1000, "SEK"], direct: true, related: ["Frankfurt", "Warsaw", "Rome", "London"] }),
  route({ from: "Warsaw", region: "europe", hours: 10, price: [400, "PLN"], related: ["Frankfurt", "Stockholm", "Milan", "London"] }),
  route({ from: "Rome", region: "europe", hours: 7, price: [90, "EUR"], direct: true, related: ["Milan", "Frankfurt", "Stockholm", "London"] }),
  route({ from: "Milan", region: "europe", hours: 7, price: [90, "EUR"], direct: true, related: ["Rome", "Frankfurt", "Warsaw", "London"] }),
  // Gulf
  route({ from: "Dubai", region: "middleEast", hours: 4, price: [350, "AED"], direct: true, related: ["Riyadh", "Jeddah", "London", "Guangzhou"] }),
  route({ from: "Riyadh", region: "middleEast", hours: 3, price: [350, "SAR"], direct: true, related: ["Dubai", "Jeddah", "Johannesburg"] }),
  route({ from: "Jeddah", region: "middleEast", hours: 2.5, price: [350, "SAR"], direct: true, related: ["Dubai", "Riyadh", "Johannesburg"] }),
  // Africa
  route({ from: "Johannesburg", region: "africa", hours: 5.5, price: [1500, "ZAR"], direct: true, related: ["Dubai", "Riyadh", "Jeddah", "London"] }),
  // China (Shenzhen travellers usually fly from Guangzhou, about an hour away)
  route({ from: "Guangzhou", region: "asia", hours: 12, price: [800, "CNY"], direct: true, related: ["Shanghai", "Beijing", "Shenzhen", "Bangkok", "Dubai", "London"] }),
  route({ from: "Shanghai", region: "asia", hours: 11, price: [800, "CNY"], direct: true, related: ["Guangzhou", "Beijing", "Shenzhen", "Bangkok", "Dubai", "London"] }),
  route({ from: "Beijing", region: "asia", hours: 12, price: [800, "CNY"], direct: true, related: ["Guangzhou", "Shanghai", "Shenzhen", "Dubai", "London"] }),
  route({ from: "Shenzhen", region: "asia", hours: 14, price: [800, "CNY"], related: ["Guangzhou", "Shanghai", "Beijing", "Dubai", "London"] }),
  // Thailand (Phuket and Chiang Mai travellers connect in Bangkok)
  route({ from: "Bangkok", region: "thailand", hours: 9, price: [2000, "THB"], direct: true, related: ["Phuket", "Chiang Mai", "Guangzhou", "Shanghai", "Dubai", "London"] }),
  route({ from: "Phuket", region: "thailand", hours: 12, price: [2000, "THB"], via: "Bangkok", related: ["Bangkok", "Chiang Mai", "Guangzhou", "Dubai", "London"] }),
  route({ from: "Chiang Mai", region: "thailand", hours: 12, price: [2000, "THB"], via: "Bangkok", related: ["Bangkok", "Phuket", "Shanghai", "Dubai", "London"] }),
  // UK rail feeders to Heathrow
  route({ from: "Manchester", to: LHR, region: "ukRail", hours: 2.5, price: [25, "GBP"], related: ["Manchester", ["Birmingham", LHR], ["Glasgow", LHR], "London"] }),
  route({ from: "Birmingham", to: LHR, region: "ukRail", hours: 1.5, price: [25, "GBP"], related: ["Birmingham", ["Manchester", LHR], ["Glasgow", LHR], "London"] }),
  route({ from: "Glasgow", to: LHR, region: "ukRail", hours: 5, price: [35, "GBP"], related: ["Glasgow", ["Manchester", LHR], ["Birmingham", LHR], "London"] }),
];

export const ROUTE_REGIONS: RouteRegion[] = ["uk", "northAmerica", "europe", "middleEast", "africa", "asia", "thailand", "ukRail"];

export const routeBySlug = (slug: string) => ROUTES.find((r) => r.slug === slug);
export const routeHref = (r: Pick<RouteInfo, "slug">) => `/routes/${r.slug}`;
export const routeFor = (from: string, to: string) => routeBySlug(slugOf(from, to));
