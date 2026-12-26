"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { todayIso } from "@/lib/format";
import { trackEvent } from "@/lib/analytics/track";

export type AlertResult = { ok: true } | { ok: false; error: string };

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const schema = z
  .object({
    from: z.string().trim().min(2).max(80),
    to: z.string().trim().min(2).max(80),
    dateFrom: date.or(z.literal("")),
    dateTo: date.or(z.literal("")),
    minKg: z.coerce.number().min(0).max(100),
  })
  .refine((d) => !d.dateTo || !d.dateFrom || d.dateTo >= d.dateFrom, { path: ["dateTo"], message: "dates" });

const fail = (e: unknown): AlertResult => {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes("up to 10")) return { ok: false, error: "limit" };
  if (msg.includes("already passed")) return { ok: false, error: "past" };
  return { ok: false, error: "generic" };
};

export async function createRouteAlert(input: { from: string; to: string; dateFrom: string; dateTo: string; minKg: number | string }): Promise<AlertResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signed_out" };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.some((i) => i.path[0] === "dateTo") ? "dates" : "invalid" };
  const d = parsed.data;
  if (d.from.toLowerCase() === d.to.toLowerCase()) return { ok: false, error: "invalid" };
  const today = todayIso();
  const supabase = await createClient();
  const { error } = await supabase.from("route_alerts").insert({
    user_id: user.id,
    departure_city: d.from,
    destination_city: d.to,
    date_from: d.dateFrom && d.dateFrom > today ? d.dateFrom : today,
    date_to: d.dateTo || null,
    min_kg: d.minKg > 0 ? d.minKg : null,
  });
  if (error) return fail(new Error(error.message));
  await trackEvent("route_alert_created");
  revalidatePath("/dashboard/alerts");
  return { ok: true };
}

const id = z.string().uuid();

export async function setRouteAlertActive(alertId: string, active: boolean): Promise<AlertResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signed_out" };
  const supabase = await createClient();
  const { error } = await supabase.from("route_alerts").update({ active }).eq("id", id.parse(alertId)).eq("user_id", user.id);
  if (error) return fail(new Error(error.message));
  revalidatePath("/dashboard/alerts");
  return { ok: true };
}

export async function deleteRouteAlert(alertId: string): Promise<AlertResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signed_out" };
  const supabase = await createClient();
  const { error } = await supabase.from("route_alerts").delete().eq("id", id.parse(alertId)).eq("user_id", user.id);
  if (error) return fail(new Error(error.message));
  revalidatePath("/dashboard/alerts");
  return { ok: true };
}
