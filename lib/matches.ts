import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { DisputeRow, HandoverRow, ItemRow, MatchRow, PaymentRow, TripRow } from "@/types/database";

export type MatchView = MatchRow & {
  trip: Pick<TripRow, "id" | "departure_city" | "destination_city" | "flight_date" | "airline" | "price_per_kg" | "traveller_note" | "remaining_kg"> | null;
  item: Pick<ItemRow, "id" | "description" | "weight_kg" | "photo_urls" | "declared_value" | "sender_note"> | null;
  payment: PaymentRow | null;
  senderName: string;
  travellerName: string;
  /** The sender's rating from travellers (bookings they sent). */
  senderRating: { avg: number | null; count: number };
};

/**
 * Bookings the signed-in user is part of (or every booking, for admins),
 * with their trip, item, payment and both display names. Separate queries
 * keep each one under Row Level Security.
 */
export async function getMatches(opts: { ids?: string[]; limit?: number } = {}): Promise<MatchView[]> {
  const supabase = await createClient();
  let q = supabase.from("matches").select("*").order("created_at", { ascending: false }).limit(opts.limit ?? 50);
  if (opts.ids) q = q.in("id", opts.ids);
  const { data: matches } = await q;
  if (!matches?.length) return [];

  const tripIds = [...new Set(matches.map((m) => m.trip_id))];
  const itemIds = [...new Set(matches.map((m) => m.item_id))];
  const userIds = [...new Set(matches.flatMap((m) => [m.sender_id, m.traveler_id]))];
  const [trips, items, payments, profiles] = await Promise.all([
    supabase.from("trips").select("id, departure_city, destination_city, flight_date, airline, price_per_kg, traveller_note, remaining_kg").in("id", tripIds),
    supabase.from("items").select("id, description, weight_kg, photo_urls, declared_value, sender_note").in("id", itemIds),
    supabase.from("payments").select("*").in("match_id", matches.map((m) => m.id)),
    supabase.from("public_profiles").select("id, display_name, sender_avg_rating, sender_review_count").in("id", userIds),
  ]);
  const tripMap = new Map((trips.data ?? []).map((t) => [t.id, t as NonNullable<MatchView["trip"]>]));
  const itemMap = new Map((items.data ?? []).map((i) => [i.id, i as NonNullable<MatchView["item"]>]));
  const names = new Map((profiles.data ?? []).map((p) => [p.id as string, p.display_name as string]));
  const senderRatings = new Map(
    (profiles.data ?? []).map((p) => [p.id as string, { avg: p.sender_avg_rating === null ? null : Number(p.sender_avg_rating), count: Number(p.sender_review_count ?? 0) }]),
  );
  const payMap = new Map((payments.data ?? []).map((p) => [p.match_id, p as PaymentRow]));

  return matches.map((m) => ({
    ...(m as MatchRow),
    trip: tripMap.get(m.trip_id) ?? null,
    item: itemMap.get(m.item_id) ?? null,
    payment: payMap.get(m.id) ?? null,
    senderName: names.get(m.sender_id) ?? "—",
    travellerName: names.get(m.traveler_id) ?? "—",
    senderRating: senderRatings.get(m.sender_id) ?? { avg: null, count: 0 },
  }));
}

export async function getMatch(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [match] = await getMatches({ ids: [id], limit: 1 });
  if (!match) return null;
  const supabase = await createClient();
  const [handovers, disputes, reviews] = await Promise.all([
    supabase.from("handovers").select("*").eq("match_id", id).order("handover_at"),
    supabase.from("disputes").select("*").eq("match_id", id).order("opened_at", { ascending: false }),
    supabase.from("reviews").select("reviewer_id, rating, tags").eq("match_id", id),
  ]);
  return {
    match,
    handovers: (handovers.data ?? []) as HandoverRow[],
    disputes: (disputes.data ?? []) as DisputeRow[],
    reviews: (reviews.data ?? []) as { reviewer_id: string; rating: number }[],
  };
}

/** When the 24-hour protection window ends, from the collection handover. */
export function releaseDate(handovers: HandoverRow[]) {
  const c = handovers.find((h) => h.handover_type === "collection");
  return c ? new Date(new Date(c.handover_at).getTime() + 24 * 3600 * 1000) : null;
}
