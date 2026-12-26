import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type AnalyticsEvent = "signup_completed" | "kyc_submitted" | "item_posted" | "trip_posted" | "booking_created" | "referral_signup" | "route_alert_created";

/** Records a product event (no personal data). Never throws. */
export async function trackEvent(name: AnalyticsEvent) {
  try {
    await createAdminClient().from("analytics_events").insert({ kind: "event", name });
  } catch {
    // analytics must never break the action that triggered it
  }
}
