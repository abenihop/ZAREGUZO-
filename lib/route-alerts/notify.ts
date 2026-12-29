import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { formatDate, formatMoney } from "@/lib/format";
import type { CurrencyCode } from "@/types/database";

type Hit = { alert_id: string; user_id: string; trip_id: string };

const MAX_TRIPS_PER_EMAIL = 5;

/**
 * Emails members whose route alerts match newly posted trips. With a trip id
 * only that trip is checked (right after posting); without one, every trip
 * posted in the last 14 days (hourly sweep). Each alert hears about each trip
 * once. Never throws.
 */
export async function notifyRouteAlerts(tripId?: string) {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("claim_route_alert_hits", { p_trip: tripId ?? null });
    if (error) throw new Error(error.message);
    const hits = (data as unknown as Hit[]) ?? [];
    if (hits.length === 0) return { alertEmails: 0 };

    const userIds = [...new Set(hits.map((h) => h.user_id))];
    const tripIds = [...new Set(hits.map((h) => h.trip_id))];
    const [{ data: users }, { data: trips }] = await Promise.all([
      admin.from("users").select("id, email, full_name, preferred_language").in("id", userIds),
      admin.from("trips").select("id, traveler_id, departure_city, destination_city, flight_date, remaining_kg, price_per_kg, currency").in("id", tripIds),
    ]);
    const travellerIds = [...new Set((trips ?? []).map((t) => t.traveler_id))];
    const { data: profiles } = await admin.from("public_profiles").select("id, display_name, avg_rating, review_count").in("id", travellerIds);
    const tripById = new Map((trips ?? []).map((t) => [t.id, t]));
    const profileById = new Map((profiles ?? []).map((p) => [p.id as string, p]));
    const app = publicEnv.appUrl();

    let sent = 0;
    for (const u of users ?? []) {
      const mine = [...new Set(hits.filter((h) => h.user_id === u.id).map((h) => h.trip_id))]
        .map((id) => tripById.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .sort((a, b) => a.flight_date.localeCompare(b.flight_date));
      if (mine.length === 0) continue;
      const locale = u.preferred_language === "am" ? "am" : "en";
      const shown = mine.slice(0, MAX_TRIPS_PER_EMAIL);
      const list = shown
        .map((t) => {
          const p = profileById.get(t.traveler_id);
          const rating = p?.avg_rating ? ` ★${Number(p.avg_rating).toFixed(1)}` : "";
          return [
            `• ${formatDate(t.flight_date, locale, false)} · ${t.departure_city} → ${t.destination_city}`,
            `   ${t.remaining_kg} kg · ${formatMoney(Number(t.price_per_kg), t.currency as CurrencyCode, locale)}/kg · ${p?.display_name ?? ""}${rating}`,
            `   ${app}/live-journeys/${t.id}`,
          ].join("\n");
        })
        .join("\n\n")
        .concat(mine.length > shown.length ? `\n\n+ ${mine.length - shown.length} more` : "");
      const routes = [...new Set(mine.map((t) => `${t.departure_city} → ${t.destination_city}`))];
      const first = mine[0];
      const searchUrl =
        mine.length === 1
          ? `${app}/live-journeys/${first.id}`
          : `${app}/live-journeys?${new URLSearchParams({ from: first.departure_city, to: first.destination_city })}`;
      // The bell too (one per alert run, per member).
      await admin
        .rpc("notify", {
          p_user: u.id,
          p_type: "route_alert",
          p_title: mine.length > 1 ? `${mine.length} new trips on your routes` : "New trip on your route",
          p_body: routes[0] ?? "",
          p_link: searchUrl.replace(app, "") || "/live-journeys",
          p_meta: { count: mine.length, route: routes[0] ?? "", trip_id: first.id },
          p_key: `alert:${first.id}:${mine.length}`,
        })
        .then(() => undefined, () => undefined);
      const r = await sendEmail({
        template: "route_alert",
        to: u.email,
        userId: u.id,
        data: {
          name: (u.full_name ?? "").split(" ")[0] || u.email.split("@")[0],
          count: String(mine.length),
          route: routes.length === 1 ? routes[0] : routes.slice(0, 2).join(", "),
          list,
          searchUrl,
          manageUrl: `${app}/dashboard/alerts`,
        },
      });
      if (r.ok) sent += 1;
    }
    return { alertEmails: sent };
  } catch (e) {
    console.error("[route-alerts] notify failed", e);
    return { alertEmails: 0 };
  }
}
