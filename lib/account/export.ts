import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Everything Zareguzo holds about one member, as JSON (UK GDPR right of
 * access / data portability). Other people appear by first name and initial
 * only; storage file paths and staff-only notes are left out.
 */
export async function buildAccountExport(userId: string) {
  const admin = createAdminClient();
  const one = async <T,>(q: PromiseLike<{ data: T | null }>) => (await q).data;

  const user = await one(admin.from("users").select("id, email, phone, full_name, role, country, preferred_language, kyc_status, kyc_reviewed_at, kyc_rejection_reason, visa_status_confirmed, route_document_valid_confirmed, account_status, status_reason, email_verified, last_login_at, created_at, updated_at").eq("id", userId).maybeSingle());
  const matches = (await one(admin.from("matches").select("id, trip_id, item_id, traveler_id, sender_id, agreed_weight_kg, agreed_price, currency, status, contact_revealed_at, created_at, updated_at").or(`sender_id.eq.${userId},traveler_id.eq.${userId}`).order("created_at"))) ?? [];
  const matchIds = matches.map((m) => m.id);
  const others = [...new Set(matches.flatMap((m) => [m.sender_id, m.traveler_id]).filter((id) => id !== userId))];
  const none = ["00000000-0000-0000-0000-000000000000"];

  const [kyc, trips, items, payments, messages, disputes, reviewsGiven, reviewsReceived, alerts, payout, payoutsReceived, supportTickets, cancellations, referralCode, referralsMade, referredBy, emails, audit, names, notifications, devices] = await Promise.all([
    one(admin.from("kyc_documents").select("document_type, document_number, expiry_date, uploaded_at, reviewed_at, selfie_uploaded_at, delete_after").eq("user_id", userId)),
    one(admin.from("trips").select("id, departure_city, destination_city, flight_date, airline, available_kg, remaining_kg, price_per_kg, currency, status, created_at").eq("traveler_id", userId).order("created_at")),
    one(admin.from("items").select("id, description, weight_kg, destination_city, preferred_date, declared_value, status, created_at").eq("sender_id", userId).order("created_at")),
    one(admin.from("payments").select("match_id, amount, currency, method, status, platform_fee, external_reference, held_at, released_at, refund_amount, refunded_at, created_at").in("match_id", matchIds.length ? matchIds : none)),
    one(admin.from("messages").select("match_id, sender_id, body, sent_at, read_at").in("match_id", matchIds.length ? matchIds : none).order("sent_at")),
    one(admin.from("disputes").select("match_id, raised_by_user_id, reason, status, resolution_notes, opened_at, resolved_at").in("match_id", matchIds.length ? matchIds : none)),
    one(admin.from("reviews").select("match_id, rating, comment, created_at").eq("reviewer_id", userId)),
    one(admin.from("reviews").select("match_id, rating, comment, created_at, hidden_at").eq("reviewee_id", userId)),
    one(admin.from("route_alerts").select("departure_city, destination_city, date_from, date_to, min_kg, active, notified_count, created_at").eq("user_id", userId)),
    one(admin.from("payout_details").select("method, currency, account_name, details, updated_at").eq("user_id", userId).maybeSingle()),
    one(admin.from("payouts").select("match_id, amount, currency, method, reference, paid_on").eq("traveller_id", userId).order("paid_on")),
    one(admin.from("support_tickets").select("reference, topic, subject, status, created_at, closed_at, support_messages(from_team, body, created_at)").eq("user_id", userId).order("created_at")),
    one(admin.from("cancellation_requests").select("match_id, reason, details, status, refund_amount, decision_note, created_at, decided_at").eq("requested_by", userId).order("created_at")),
    one(admin.from("referral_codes").select("code, created_at").eq("user_id", userId).maybeSingle()),
    one(admin.from("referrals").select("created_at").eq("referrer_id", userId)),
    one(admin.from("referrals").select("code, created_at").eq("referred_id", userId).maybeSingle()),
    one(admin.from("email_logs").select("template, status, created_at").eq("user_id", userId).order("created_at")),
    one(admin.from("audit_log").select("entity_type, action, created_at").eq("entity_id", userId).order("created_at")),
    one(admin.from("public_profiles").select("id, display_name").in("id", others.length ? others : none)),
    one(admin.from("notifications").select("type, title, body, is_read, created_at").eq("user_id", userId).order("created_at")),
    one(admin.from("push_subscriptions").select("device, created_at, last_success_at").eq("user_id", userId).order("created_at")),
  ]);
  const myEmail = (user as { email?: string } | null)?.email?.toLowerCase();
  const cityRequests = myEmail
    ? await one(admin.from("city_requests").select("from_city, to_city, email, created_at, notified_at").or(`user_id.eq.${userId},email.eq.${myEmail}`).order("created_at"))
    : await one(admin.from("city_requests").select("from_city, to_city, email, created_at, notified_at").eq("user_id", userId).order("created_at"));
  const nameOf = new Map((names ?? []).map((n) => [n.id as string, n.display_name as string]));
  const who = (id: string | null) => (id === null ? "Zareguzo (automatic update)" : id === userId ? "you" : nameOf.get(id) ?? "another member");

  return {
    exported_at: new Date().toISOString(),
    exported_by: "Zareguzo Ltd · info@zareguzo.site",
    note: "Your personal data held by Zareguzo. Other members appear by first name and initial only.",
    account: user,
    identity_checks: kyc ?? [],
    trips: trips ?? [],
    items: items ?? [],
    bookings: matches.map((m) => ({
      id: m.id,
      your_role: m.sender_id === userId ? "sender" : "traveller",
      other_person: who(m.sender_id === userId ? m.traveler_id : m.sender_id),
      agreed_weight_kg: m.agreed_weight_kg,
      agreed_price: m.agreed_price,
      currency: m.currency,
      status: m.status,
      contact_shared_at: m.contact_revealed_at,
      created_at: m.created_at,
    })),
    payments: payments ?? [],
    notifications: notifications ?? [],
    phones_with_notifications: devices ?? [],
    chat_messages: (messages ?? []).map((x) => ({ booking: x.match_id, from: who(x.sender_id), body: x.body, sent_at: x.sent_at, read_at: x.read_at })),
    disputes: (disputes ?? []).map((d) => ({ booking: d.match_id, raised_by: who(d.raised_by_user_id), reason: d.reason, status: d.status, decision: d.resolution_notes, opened_at: d.opened_at, resolved_at: d.resolved_at })),
    reviews_you_gave: reviewsGiven ?? [],
    reviews_about_you: reviewsReceived ?? [],
    route_alerts: alerts ?? [],
    city_requests: (cityRequests ?? []).map((c) => ({ route: `${c.from_city} → ${c.to_city}`, email: c.email, asked_at: c.created_at, route_open_email_sent_at: c.notified_at })),
    payout_details: payout,
    payouts_received: (payoutsReceived ?? []).map((x) => ({ booking: x.match_id, amount: x.amount, currency: x.currency, method: x.method, reference: x.reference, paid_on: x.paid_on })),
    cancellation_requests: (cancellations ?? []).map((c) => ({ booking: c.match_id, reason: c.reason, details: c.details, status: c.status, refund: c.refund_amount, team_note: c.decision_note, asked_at: c.created_at, decided_at: c.decided_at })),
    support_requests: (supportTickets ?? []).map((s) => ({
      reference: s.reference,
      topic: s.topic,
      subject: s.subject,
      status: s.status,
      opened_at: s.created_at,
      closed_at: s.closed_at,
      messages: (((s as unknown as { support_messages?: { from_team: boolean; body: string; created_at: string }[] }).support_messages) ?? []).map((m) => ({ from: m.from_team ? "Zareguzo team" : "you", body: m.body, sent_at: m.created_at })),
    })),
    invitations: { your_code: (referralCode as { code?: string } | null)?.code ?? null, people_you_invited: (referralsMade ?? []).length, you_were_invited_with: (referredBy as { code?: string } | null)?.code ?? null },
    emails_sent_to_you: emails ?? [],
    account_history: audit ?? [],
  };
}
