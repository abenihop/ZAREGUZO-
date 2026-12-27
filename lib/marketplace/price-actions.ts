"use server";

import { createClient } from "@/lib/supabase/server";
import { CURRENCY_CODES, type CurrencyCode } from "@/types/database";

export type PriceSuggestion = { scope: "route" | "all"; count: number; low: number; median: number; high: number } | null;

/** What travellers typically charge per kg on a route (3+ recent trips), or across all routes. */
export async function getPriceSuggestion(from: string, to: string, currency: string): Promise<PriceSuggestion> {
  if (!(CURRENCY_CODES as readonly string[]).includes(currency) || from.trim().length < 2 || to.trim().length < 2) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("route_price_stats", { p_from: from.trim().slice(0, 80), p_to: to.trim().slice(0, 80), p_currency: currency as CurrencyCode });
  const d = data as Record<string, unknown> | null;
  if (!d) return null;
  return { scope: d.scope === "route" ? "route" : "all", count: Number(d.count), low: Number(d.low), median: Number(d.median), high: Number(d.high) };
}
