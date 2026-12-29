import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** The signed-in member's most recent routes (from their own trips and items), for one-tap chips on the post forms. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user?.profile) return NextResponse.json({ routes: [] }, { headers: { "Cache-Control": "no-store" } });
  const supabase = await createClient();
  const [trips, items] = await Promise.all([
    supabase.from("trips").select("departure_city, destination_city, created_at").eq("traveler_id", user.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("items").select("departure_city, destination_city, created_at").eq("sender_id", user.id).order("created_at", { ascending: false }).limit(10),
  ]);
  const rows = [...(trips.data ?? []), ...(items.data ?? [])]
    .filter((r) => r.departure_city && r.destination_city)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const seen = new Set<string>();
  const routes: { from: string; to: string }[] = [];
  for (const r of rows) {
    const key = `${r.departure_city}|${r.destination_city}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    routes.push({ from: r.departure_city!, to: r.destination_city });
    if (routes.length === 3) break;
  }
  return NextResponse.json({ routes }, { headers: { "Cache-Control": "private, no-store" } });
}
