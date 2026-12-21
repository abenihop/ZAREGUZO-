import "server-only";
import type { MessageKey } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";

export type Tint = "blue" | "green" | "purple" | "cyan" | "yellow" | "orange";

export type Corridor = {
  from: string;
  to: string;
  badge: MessageKey;
  tint: Tint;
  /** Where "Book →" goes. */
  href: string;
};

/** The six homepage corridors, in display order. */
export const HOME_CORRIDORS: Corridor[] = [
  { from: "London", to: "Addis Ababa", badge: "home.corridors.mostPopular", tint: "blue", href: "/routes/london-to-addis-ababa" },
  { from: "Washington DC", to: "Addis Ababa", badge: "home.corridors.highDemand", tint: "green", href: "/routes/washington-dc-to-addis-ababa" },
  { from: "Manchester", to: "London Heathrow", badge: "home.corridors.ukDomestic", tint: "purple", href: "/live-journeys?from=Manchester&to=London%20Heathrow" },
  { from: "Birmingham", to: "London Heathrow", badge: "home.corridors.ukDomestic", tint: "cyan", href: "/live-journeys?from=Birmingham&to=London%20Heathrow" },
  { from: "Dubai", to: "Addis Ababa", badge: "home.corridors.growing", tint: "yellow", href: "/routes/dubai-to-addis-ababa" },
  { from: "Glasgow", to: "Addis Ababa", badge: "home.corridors.newCorridor", tint: "orange", href: "/routes/glasgow-to-addis-ababa" },
];

export type CorridorAvailability = { travellers: number; nextDate: string | null };

const key = (from: string, to: string) => `${from.toLowerCase()}→${to.toLowerCase()}`;

/**
 * Live counts of open trips with space left, per corridor. Uses the public
 * (Row Level Security) view of open trips. Returns zeros if Supabase is not
 * reachable, so the homepage never breaks.
 */
export async function getCorridorAvailability(): Promise<Map<string, CorridorAvailability>> {
  const result = new Map<string, CorridorAvailability>();
  try {
    const supabase = await createClient();
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from("trips")
      .select("traveler_id, departure_city, destination_city, flight_date")
      .eq("status", "open")
      .gt("remaining_kg", 0)
      .gte("flight_date", today)
      .order("flight_date", { ascending: true })
      .limit(1000);
    if (error || !data) return result;

    const travellers = new Map<string, Set<string>>();
    for (const trip of data) {
      const k = key(trip.departure_city, trip.destination_city);
      if (!travellers.has(k)) travellers.set(k, new Set());
      travellers.get(k)!.add(trip.traveler_id);
      if (!result.has(k)) result.set(k, { travellers: 0, nextDate: trip.flight_date });
    }
    for (const [k, set] of travellers) result.get(k)!.travellers = set.size;
  } catch {
    // Supabase not configured: show the corridors without live numbers.
  }
  return result;
}

export function availabilityFor(map: Map<string, CorridorAvailability>, c: Corridor): CorridorAvailability {
  return map.get(key(c.from, c.to)) ?? { travellers: 0, nextDate: null };
}
