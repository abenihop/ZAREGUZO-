import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { formatDate, formatMoney } from "@/lib/format";
import type { CurrencyCode } from "@/types/database";

/** Emails a traveller's followers when they post a new trip (once, right after posting). Never throws. */
export async function notifyFollowers(tripId: string) {
  try {
    const admin = createAdminClient();
    const { data: trip } = await admin
      .from("trips")
      .select("id, traveler_id, departure_city, destination_city, flight_date, remaining_kg, price_per_kg, currency, status")
      .eq("id", tripId)
      .maybeSingle();
    if (!trip || trip.status !== "open") return { followerEmails: 0 };
    const [{ data: traveller }, { data: follows }] = await Promise.all([
      admin.from("users").select("full_name, kyc_status, account_status").eq("id", trip.traveler_id).maybeSingle(),
      admin.from("traveller_follows").select("follower_id").eq("traveller_id", trip.traveler_id).limit(1000),
    ]);
    if (!traveller || traveller.kyc_status !== "approved" || traveller.account_status !== "active" || !follows?.length) return { followerEmails: 0 };
    const { data: users } = await admin
      .from("users")
      .select("id, email, full_name, preferred_language")
      .in("id", follows.map((f) => f.follower_id))
      .eq("account_status", "active")
      .is("deleted_at", null);
    const parts = (traveller.full_name ?? "").trim().split(/\s+/);
    const travellerName = parts[0] ? `${parts[0]}${parts[1] ? ` ${parts[1][0]}.` : ""}` : "A traveller";
    const app = publicEnv.appUrl();
    let sent = 0;
    for (const u of users ?? []) {
      const locale = u.preferred_language === "am" ? "am" : "en";
      const r = await sendEmail({
        template: "followed_trip",
        to: u.email,
        userId: u.id,
        data: {
          name: (u.full_name ?? "").split(" ")[0] || u.email.split("@")[0],
          traveller: travellerName,
          route: `${trip.departure_city} → ${trip.destination_city}`,
          details: `${formatDate(trip.flight_date, locale, false)} · ${trip.remaining_kg} kg · ${formatMoney(Number(trip.price_per_kg), trip.currency as CurrencyCode, locale)}/kg`,
          tripUrl: `${app}/live-journeys/${trip.id}`,
          manageUrl: `${app}/dashboard/saved`,
        },
      });
      if (r.ok) sent += 1;
    }
    return { followerEmails: sent };
  } catch (e) {
    console.error("[follow] notify failed", e);
    return { followerEmails: 0 };
  }
}
