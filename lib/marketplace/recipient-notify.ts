import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";

/**
 * Emails the named recipient their tracking link and collection code once the
 * booking is paid (only if the sender gave an email). Sent once per address.
 */
export async function notifyRecipient(matchId: string) {
  const admin = createAdminClient();
  const { data: r } = await admin.from("match_recipients").select("full_name, email, track_token, notified_at").eq("match_id", matchId).maybeSingle();
  if (!r?.email || r.notified_at) return false;
  const { data: m } = await admin.from("matches").select("status, sender_id, trip_id").eq("id", matchId).maybeSingle();
  if (!m || !["paid_escrow", "handed_to_traveler", "in_transit"].includes(m.status)) return false;
  const [{ data: sender }, { data: trip }, { data: codes }] = await Promise.all([
    admin.from("users").select("full_name, preferred_language").eq("id", m.sender_id).maybeSingle(),
    admin.from("trips").select("departure_city, destination_city").eq("id", m.trip_id).maybeSingle(),
    admin.from("match_codes").select("collection_code").eq("match_id", matchId).maybeSingle(),
  ]);
  if (!sender || !trip || !codes) return false;
  const res = await sendEmail({
    template: "recipient_tracking",
    to: r.email,
    locale: sender.preferred_language === "am" ? "am" : "en",
    data: {
      name: r.full_name.split(" ")[0] || r.full_name,
      senderName: sender.full_name.split(" ")[0] || sender.full_name,
      route: `${trip.departure_city} → ${trip.destination_city}`,
      code: codes.collection_code,
      trackUrl: `${publicEnv.appUrl()}/track/${r.track_token}`,
    },
  });
  if (res.ok) await admin.from("match_recipients").update({ notified_at: new Date().toISOString() }).eq("match_id", matchId);
  return res.ok;
}
