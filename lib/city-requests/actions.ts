"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveUserWithRole, getCurrentUser } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { CITIES } from "@/lib/site";
import { routeFor, routeHref } from "@/lib/routes-data";

const ADDIS = "Addis Ababa";

/** "  new   YORK " → "New York"; known cities keep their usual spelling. */
function tidyCity(raw: string) {
  const s = raw.trim().replace(/\s+/g, " ");
  const known = CITIES.find((c) => c.value.toLowerCase() === s.toLowerCase());
  if (known) return known.value;
  return s.replace(/(^|[\s-])(\p{Ll})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

const schema = z.object({
  city: z.string().trim().min(2).max(80).refine((v) => /\p{L}/u.test(v) && !/[<>@/\\]|https?:/i.test(v)),
  direction: z.enum(["to", "from"]),
  email: z.string().trim().toLowerCase().email().max(200),
  locale: z.enum(["en", "am"]).catch("en"),
  website: z.string().max(0).optional(), // honeypot: people never fill it
  startedAt: z.coerce.number(),
});

export type CityRequestResult =
  | { ok: true; route: string; already?: boolean }
  | { ok: false; error: "exists"; href: string; route: string }
  | { ok: false; error: "invalid" | "too_many" | "generic"; fields?: string[] };

export async function submitCityRequest(input: Record<string, string>): Promise<CityRequestResult> {
  const p = schema.safeParse(input);
  if (!p.success) {
    if (input.website) return { ok: true, route: "" }; // bot: pretend it worked
    return { ok: false, error: "invalid", fields: p.error.issues.map((i) => String(i.path[0])) };
  }
  const d = p.data;
  const city = tidyCity(d.city);
  if (city.toLowerCase() === ADDIS.toLowerCase()) return { ok: false, error: "invalid", fields: ["city"] };
  const [from, to] = d.direction === "to" ? [city, ADDIS] : [ADDIS, city];
  const route = `${from} → ${to}`;
  if (Date.now() - d.startedAt < 2000) return { ok: true, route };

  const existing = routeFor(from, to);
  if (existing) return { ok: false, error: "exists", href: routeHref(existing), route };

  const admin = createAdminClient();
  const [{ count: mine }, { count: all }] = await Promise.all([
    admin.from("city_requests").select("id", { count: "exact", head: true }).eq("email", d.email).gte("created_at", new Date(Date.now() - 24 * 3600e3).toISOString()),
    admin.from("city_requests").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 3600e3).toISOString()),
  ]);
  if ((mine ?? 0) >= 5 || (all ?? 0) >= 100) return { ok: false, error: "too_many" };

  const user = await getCurrentUser().catch(() => null);
  const { error } = await admin
    .from("city_requests")
    .insert({ from_city: from, to_city: to, email: d.email, user_id: user?.profile?.id ?? null, locale: d.locale });
  if (error?.code === "23505") return { ok: true, route, already: true };
  if (error) {
    console.error("[city-request] insert failed", error.message);
    return { ok: false, error: "generic" };
  }
  after(() =>
    sendEmail({ template: "city_request_received", to: d.email, locale: d.locale, data: { route, liveUrl: `${publicEnv.appUrl()}/live-journeys` } }).catch((e) =>
      console.error("[city-request] email failed", e),
    ),
  );
  return { ok: true, route };
}

const notifySchema = z.object({
  from: z.string().trim().min(2).max(80),
  to: z.string().trim().min(2).max(80),
  link: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || (v.startsWith("/") && !v.startsWith("//")), "Use a link on this site, starting with /"),
});

/** Admin: email everyone waiting for a route that it is open, once. */
export async function notifyCityRoute(input: { from: string; to: string; link: string }): Promise<{ ok: true; sent: number } | { ok: false; error: string }> {
  const user = await getActiveUserWithRole("admin");
  if (!user) return { ok: false, error: "Admins only" };
  const p = notifySchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Check the link" };
  const { from, to } = p.data;
  const page = routeFor(from, to);
  const path = p.data.link || (page ? routeHref(page) : `/live-journeys?${new URLSearchParams({ from, to })}`);

  const admin = createAdminClient();
  const { data: rows, error } = await admin
    .from("city_requests")
    .select("id, from_city, to_city, email, locale")
    .is("notified_at", null)
    .ilike("from_city", from)
    .ilike("to_city", to)
    .limit(2000);
  if (error) return { ok: false, error: error.message };
  const waiting = (rows ?? []).filter((r) => r.from_city.trim().toLowerCase() === from.toLowerCase() && r.to_city.trim().toLowerCase() === to.toLowerCase());
  if (waiting.length === 0) return { ok: false, error: "Nobody is waiting for this route" };

  const route = `${waiting[0].from_city} → ${waiting[0].to_city}`;
  const url = `${publicEnv.appUrl()}${path}`;
  let sent = 0;
  for (const r of waiting) {
    const res = await sendEmail({ template: "city_route_open", to: r.email, locale: r.locale, data: { route, routeUrl: url } }).catch(() => null);
    if (res?.ok) sent++;
  }
  await admin.from("city_requests").update({ notified_at: new Date().toISOString(), notified_by: user.id }).in("id", waiting.map((r) => r.id));
  await admin.rpc("log_admin_action", { p_actor_id: user.id, p_entity: "city_request", p_entity_id: waiting[0].id, p_action: "city_route_opened", p_metadata: { route, people: waiting.length, emailed: sent, link: path } });
  revalidatePath("/admin/city-requests");
  return { ok: true, sent };
}
