import "server-only";
import { createClient } from "@/lib/supabase/server";

export type TravellerTrust = {
  deliveries_completed: number;
  /** Median minutes to reply; null until there are 3 replies to go on. */
  reply_minutes: number | null;
  top_traveller: boolean;
};

/** Trust figures for several travellers at once (one database call). */
export async function getTravellerTrust(ids: string[]): Promise<Map<string, TravellerTrust>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("traveller_trust", { p_ids: unique });
    return new Map((data ?? []).map((r) => [r.id, { deliveries_completed: r.deliveries_completed, reply_minutes: r.reply_minutes, top_traveller: r.top_traveller }]));
  } catch {
    return new Map();
  }
}
