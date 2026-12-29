import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { cityByName } from "@/lib/site";
import { routeFor } from "@/lib/routes-data";

export const ADDIS = "Addis Ababa";

/** Cities people can reasonably travel between to catch a flight. */
const NEARBY_GROUPS: string[][] = [
  ["London", "Manchester", "Birmingham", "Glasgow", "Leeds", "Edinburgh", "London Heathrow"],
  ["Washington DC", "New York", "Atlanta"],
  ["Los Angeles", "Seattle"],
  ["Toronto"],
  ["Frankfurt", "Stockholm", "Warsaw", "Rome", "Milan"],
  ["Dubai", "Sharjah", "Abu Dhabi", "Riyadh", "Jeddah"],
  ["Guangzhou", "Shanghai", "Beijing", "Shenzhen", "Bangkok", "Phuket", "Chiang Mai"],
  ["Johannesburg"],
];

/** Shown when nothing nearby has trips either. */
const BUSIEST_INBOUND = ["London", "Washington DC", "Dubai"];
const BUSIEST_OUTBOUND = ["London", "Washington DC", "Dubai"];

const k = (from: string, to: string) => `${from.toLowerCase()}→${to.toLowerCase()}`;

/** Bookable travellers per route, in one grouped query (cached per request). */
export const getRouteCounts = cache(async (): Promise<Map<string, number>> => {
  const map = new Map<string, number>();
  try {
    const { data } = await (await createClient()).rpc("open_route_counts");
    for (const r of data ?? []) map.set(k(r.departure_city, r.destination_city), r.travellers);
  } catch {
    // Supabase not configured: suggestions show without numbers.
  }
  return map;
});

export type NearbyChip = { from: string; to: string; city: string; outbound: boolean; count: number };
export type NearbySuggestion = {
  /** The city the visitor searched for, when it's a real city (for the title). */
  city: string | null;
  outbound: boolean;
  /** Bookable travellers on the exact route searched (0 = none at all). */
  exactCount: number;
  chips: NearbyChip[];
  nearby: boolean;
};

const canon = (city: string) => cityByName(city)?.value ?? null;

/**
 * Nearby routes with travellers for an empty search: same direction (to or
 * from Addis Ababa), cities in the same group first, else the busiest routes.
 */
export async function suggestNearby(fromInput: string, toInput: string, max = 3): Promise<NearbySuggestion> {
  const counts = await getRouteCounts();
  const from = canon(fromInput);
  const to = canon(toInput);
  const outbound = from === ADDIS && to !== ADDIS;
  // The city on the far side of Addis Ababa.
  const city = outbound ? to : from && from !== ADDIS ? from : null;
  const count = (c: string) => counts.get(outbound ? k(ADDIS, c) : k(c, ADDIS)) ?? 0;
  const chip = (c: string): NearbyChip => ({ from: outbound ? ADDIS : c, to: outbound ? c : ADDIS, city: c, outbound, count: count(c) });
  const exactCount = from && to ? counts.get(k(from, to)) ?? 0 : 0;

  const group = city ? NEARBY_GROUPS.find((g) => g.includes(city)) ?? [] : [];
  const near = group.filter((c) => c !== city && count(c) > 0).sort((a, b) => count(b) - count(a)).slice(0, max);
  if (near.length) return { city, outbound, exactCount, chips: near.map(chip), nearby: true };

  // Busiest routes in this direction with travellers; else the usual busy corridors.
  const live = [...counts.entries()]
    .map(([key, n]) => ({ key, n, parts: key.split("→") }))
    .filter(({ parts }) => (outbound ? parts[0] === ADDIS.toLowerCase() : parts[1] === ADDIS.toLowerCase()))
    .map(({ parts, n }) => ({ c: canon(outbound ? parts[1] : parts[0]), n }))
    .filter((x): x is { c: string; n: number } => Boolean(x.c) && x.c !== city && x.c !== ADDIS)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.c);
  const defaults = (outbound ? BUSIEST_OUTBOUND : BUSIEST_INBOUND).filter((c) => c !== city && routeFor(outbound ? ADDIS : c, outbound ? c : ADDIS));
  const picks = [...new Set([...live, ...defaults])].slice(0, max);
  return { city, outbound, exactCount, chips: picks.map(chip), nearby: false };
}
