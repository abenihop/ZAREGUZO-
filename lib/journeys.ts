import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/format";
import type { TripRow } from "@/types/database";
import { getTravellerTrust, type TravellerTrust } from "@/lib/trust";

export type TravellerProfile = {
  id: string;
  display_name: string;
  kyc_verified: boolean;
  avg_rating: number | null;
  review_count: number;
  member_since: string;
};

export type Journey = TripRow & { traveller: TravellerProfile; trust?: TravellerTrust };

export type JourneyFilters = { from?: string; to?: string; date?: string; kg?: number };

const TRIP_COLUMNS =
  "id, traveler_id, departure_city, destination_city, flight_date, airline, available_kg, remaining_kg, price_per_kg, currency, status, created_at, updated_at";

/** Escapes % and _ so a search term is matched literally by ilike. */
const likeLiteral = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

async function attachProfiles(trips: TripRow[]): Promise<Journey[]> {
  if (trips.length === 0) return [];
  const supabase = await createClient();
  const ids = [...new Set(trips.map((t) => t.traveler_id))];
  const [{ data }, trust] = await Promise.all([
    supabase.from("public_profiles").select("id, display_name, kyc_verified, avg_rating, review_count, member_since").in("id", ids),
    getTravellerTrust(ids),
  ]);
  const byId = new Map((data ?? []).map((p) => [p.id as string, p as TravellerProfile]));
  // Only verified, active travellers are bookable, so only they are listed.
  return trips.flatMap((t) => {
    const traveller = byId.get(t.traveler_id);
    return traveller?.kyc_verified ? [{ ...t, traveller, trust: trust.get(t.traveler_id) }] : [];
  });
}

/**
 * Open trips with space left, flying today or later, from verified travellers.
 * Uses the visitor's own Supabase session, so Row Level Security applies.
 */
export async function searchJourneys(filters: JourneyFilters, limit = 60): Promise<Journey[]> {
  try {
    const supabase = await createClient();
    const today = todayIso();
    let q = supabase
      .from("trips")
      .select(TRIP_COLUMNS)
      .eq("status", "open")
      .gt("remaining_kg", 0)
      .gte("flight_date", filters.date && filters.date > today ? filters.date : today)
      .order("flight_date", { ascending: true })
      .order("price_per_kg", { ascending: true })
      .limit(limit);
    if (filters.from) q = q.ilike("departure_city", `%${likeLiteral(filters.from)}%`);
    if (filters.to) q = q.ilike("destination_city", `%${likeLiteral(filters.to)}%`);
    if (filters.kg && filters.kg > 0) q = q.gte("remaining_kg", filters.kg);
    const { data, error } = await q;
    if (error || !data) return [];
    return attachProfiles(data as TripRow[]);
  } catch {
    return []; // Supabase not configured
  }
}

/** One journey for the detail page, or null if it isn't open and bookable. */
export async function getJourney(id: string): Promise<Journey | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("trips").select(TRIP_COLUMNS).eq("id", id).maybeSingle();
    if (!data) return null;
    const [journey] = await attachProfiles([data as TripRow]);
    return journey ?? null;
  } catch {
    return null;
  }
}
