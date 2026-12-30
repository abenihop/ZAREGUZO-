import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getActiveUserWithRole } from "@/lib/auth/session";
import { sendEmail, EMAIL_TEMPLATES, type EmailTemplate, type EmailTemplateData } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { formatDate } from "@/lib/format";

/**
 * Admin-only: send any template with sample data to check Resend and the
 * wording in both languages.
 *   GET  /api/emails/test           → list templates
 *   POST /api/emails/test  { template, to?, locale? }  (to defaults to the admin's own email)
 */
export async function GET() {
  const admin = await getActiveUserWithRole("admin");
  if (!admin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ templates: EMAIL_TEMPLATES });
}

const bodySchema = z.object({
  template: z.enum(EMAIL_TEMPLATES),
  to: z.email().optional(),
  locale: z.enum(["en", "am"]).optional(),
});

export async function POST(request: NextRequest) {
  const admin = await getActiveUserWithRole("admin");
  if (!admin) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: z.flattenError(parsed.error).fieldErrors }, { status: 400 });
  }

  const { template, locale } = parsed.data;
  const to = parsed.data.to ?? admin.profile.email;
  const result = await sendEmail({
    template,
    to,
    userId: admin.id,
    locale: locale ?? admin.profile.preferred_language,
    data: sampleData(template, admin.profile.full_name, (locale ?? admin.profile.preferred_language) === "am" ? "am" : "en"),
  });

  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}

function sampleData<T extends EmailTemplate>(template: T, name: string, locale: "en" | "am" = "en"): EmailTemplateData[T] {
  const flightDate = formatDate("2026-12-28", locale, false);
  const app = publicEnv.appUrl();
  const matchUrl = `${app}/dashboard/matches/sample`;
  const route = "London → Addis Ababa";
  const samples: EmailTemplateData = {
    welcome: { name, dashboardUrl: `${app}/dashboard` },
    confirm_email: { name, confirmUrl: `${app}/auth/confirm?sample=1` },
    account_exists: { name, loginUrl: `${app}/login` },
    password_reset: { name, resetUrl: `${app}/reset-password?sample=1` },
    kyc_submitted: { name },
    kyc_approved: { name, dashboardUrl: `${app}/dashboard` },
    kyc_rejected: { name, reason: "The photo was blurred (sample)", kycUrl: `${app}/dashboard/kyc` },
    payment_instructions: { name, route, amount: "£24.00", method: "Bank transfer", reference: "ZG-3F2A9C1B", details: "UK bank account (GBP)\nAccount name: Zareguzo Ltd\nSort code: 00-00-00 (sample)\nAccount number: 00000000 (sample)", matchUrl },
    match_created: { name, route, weightKg: "3", price: "£24.00", matchUrl },
    booking_request: { name, sender: "Sara", route, weightKg: "3", price: "£24.00", spaceNote: "You have 7 kg left on this trip.", hours: "48", matchUrl },
    request_accepted: { name, traveller: "Abebe", route, weightKg: "2.5", price: "£20.00", changeNote: "You asked for 3 kg for £24.00; the traveller can take 2.5 kg for £20.00.", hours: "24", matchUrl },
    request_declined: { name, traveller: "Abebe", route, reasonLine: "Their note: \"My bag is full of family gifts this time (sample).\"", searchUrl: `${app}/live-journeys` },
    request_expired: { name, route, hours: "48", searchUrl: `${app}/live-journeys` },
    match_paid_escrow: { name, route, amount: "£24.00", matchUrl, labelUrl: `${matchUrl}/label` },
    payment_reported: { name, reference: "ZG-3F2A9C1B", route, amount: "£24.00", method: "Bank transfer", sender: "Sara M.", note: "Barclays Faster Payment, ref ZG-3F2A9C1B (sample)", matchUrl },
    payment_released: { name, route, amount: "£21.60", reference: "ZG-3F2A9C1B", payoutLine: "Our team is now sending it to your bank transfer account (GBP).", payoutUrl: `${app}/dashboard/payout` },
    payout_sent: { name, amount: "£21.60", route, reference: "ZG-3F2A9C1B", paidOn: "Sat 3 Jan", method: "Bank transfer", transferRef: "BACS-77812 (sample)", matchUrl },
    payment_reminder: { name, route, amount: "£24.00", reference: "ZG-3F2A9C1B", hoursLeft: "12", matchUrl: `${app}/dashboard` },
    booking_cancelled_sender: { name, route, reference: "ZG-3F2A9C1B", hours: "24", searchUrl: `${app}/live-journeys` },
    booking_cancelled_traveller: { name, route, reference: "ZG-3F2A9C1B", hours: "24", matchUrl: `${app}/dashboard` },
    dropoff_reminder_sender: { name, route, reference: "ZG-3F2A9C1B", flightDate, matchUrl: `${app}/dashboard` },
    dropoff_reminder_traveller: { name, route, reference: "ZG-3F2A9C1B", flightDate, matchUrl: `${app}/dashboard` },
    chat_unread: { name, from: "Abebe", count: "2", route: "London → Addis Ababa", reference: "ZG-3F2A9C1B", matchUrl: `${app}/dashboard` },
    route_alert: { name, count: "1", route: "London → Addis Ababa", list: "Sat 3 Jan · London → Addis Ababa · 12 kg free · £8/kg · Abebe K. (sample)", searchUrl: `${app}/live-journeys`, manageUrl: `${app}/dashboard/alerts` },
    payouts_due: { name, count: "1", list: "ZG-3F2A9C1B · Abebe K. · £21.60 · London → Addis Ababa (sample)", adminUrl: `${app}/admin/matches?status=delivered` },
    handover_required: { name, route, handoverType: "drop-off", matchUrl },
    delivery_confirmed: { name, route, releaseDate: formatDate("2026-12-19", locale), matchUrl },
    dispute_opened: { name, route, matchUrl },
    dispute_resolved: { name, route, outcome: "Resolved in favour of the sender", notes: "Refund issued (sample).", matchUrl },
    business_enquiry: { company: "Acme Pharma", contactName: "Liya T", email: "liya@acme.example", phone: "+44 20 0000 0000", country: "United Kingdom", routes: "London → Addis Ababa", frequency: "Every week", items: "Medical samples", message: "We need weekly deliveries.", adminUrl: `${app}/admin/enquiries` },
    followed_trip: { name, traveller: "Abebe K.", route: "London → Addis Ababa", details: "Fri 15 Jan · 10 kg · £8/kg", tripUrl: `${app}/live-journeys`, manageUrl: `${app}/dashboard/saved` },
    admin_daily_summary: { name, date: "Sun 27 Dec", urgent: "⚠️ Needs attention today:\n• 2 payments reported by senders and waiting to be checked", yesterday: "• New members: 4\n• Bookings made: 3", waiting: "• ID checks to review: 2\n• Payments to check: 2", adminUrl: `${app}/admin` },
    enquiry_received: { name, company: "Acme Pharma", liveUrl: `${app}/live-journeys` },
    city_request_received: { route: "Leeds → Addis Ababa", liveUrl: `${app}/live-journeys` },
    city_route_open: { route: "Leeds → Addis Ababa", routeUrl: `${app}/live-journeys?from=Leeds` },
    recipient_tracking: { name, senderName: "Abebe", route: "London → Addis Ababa", code: "482913", trackUrl: `${app}/track/sample` },
    account_deleted: { name },
    account_suspended: { name, reason: "Sample reason for testing" },
    support_ticket_received: { name, reference: "ZT-1A2B3C", subject: "Payment not showing", ticketUrl: `${app}/dashboard/support` },
    support_reply: { name, reference: "ZT-1A2B3C", subject: "Payment not showing", reply: "Thanks, we've found your payment and moved it into escrow.", ticketUrl: `${app}/dashboard/support` },
    cancellation_requested: { name, other: "Abebe K.", reference: "ZG-EA000000", route: "London → Addis Ababa", reason: "My travel plans changed", details: "", bookingUrl: `${app}/dashboard` },
    cancellation_team_alert: { reference: "ZG-EA000000", route: "London → Addis Ababa", requester: name, role: "sender", reason: "My travel plans changed", details: "", amount: "£40", flight: "Flight Tue 5 Jan", adminUrl: `${app}/admin/cancellations` },
    cancellation_approved: { name, reference: "ZG-EA000000", route: "London → Addis Ababa", outcome: "£40 is being refunded to the sender.", note: "", bookingUrl: `${app}/dashboard` },
    cancellation_refused: { name, reference: "ZG-EA000000", route: "London → Addis Ababa", note: "The flight is tomorrow; please hand over as agreed.", bookingUrl: `${app}/dashboard` },
    support_team_alert: { kind: "New support request", reference: "ZT-1A2B3C", topic: "Payment", member: name, email: "member@example.com", subject: "Payment not showing", booking: "ZG-EA000000", message: "I paid yesterday by bank transfer.", adminUrl: `${app}/admin/support` },
    two_step_reset: { name, reason: "Lost phone (sample)", loginUrl: `${app}/login` },
    admin_email_changed: { name, oldEmail: "old@example.com", newEmail: "new@example.com", reason: "Sample reason" },
  };
  return samples[template];
}
