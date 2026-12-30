/** Every transactional email and the data it needs. */
export type EmailTemplateData = {
  welcome: { name: string; dashboardUrl: string };
  confirm_email: { name: string; confirmUrl: string };
  account_exists: { name: string; loginUrl: string };
  password_reset: { name: string; resetUrl: string };
  kyc_submitted: { name: string };
  kyc_approved: { name: string; dashboardUrl: string };
  kyc_rejected: { name: string; reason: string; kycUrl: string };
  match_created: { name: string; route: string; weightKg: string; price: string; matchUrl: string };
  booking_request: { name: string; sender: string; route: string; weightKg: string; price: string; spaceNote: string; hours: string; matchUrl: string };
  request_accepted: { name: string; traveller: string; route: string; weightKg: string; price: string; changeNote: string; hours: string; matchUrl: string };
  request_declined: { name: string; traveller: string; route: string; reasonLine: string; searchUrl: string };
  request_expired: { name: string; route: string; hours: string; searchUrl: string };
  payment_instructions: { name: string; route: string; amount: string; method: string; reference: string; details: string; matchUrl: string };
  match_paid_escrow: { name: string; route: string; amount: string; matchUrl: string; labelUrl: string };
  payment_reported: { name: string; reference: string; route: string; amount: string; method: string; sender: string; note: string; matchUrl: string };
  payment_released: { name: string; route: string; amount: string; reference: string; payoutLine: string; payoutUrl: string };
  payout_sent: { name: string; amount: string; route: string; reference: string; paidOn: string; method: string; transferRef: string; matchUrl: string };
  payouts_due: { name: string; count: string; list: string; adminUrl: string };
  chat_unread: { name: string; from: string; count: string; route: string; reference: string; matchUrl: string };
  route_alert: { name: string; count: string; route: string; list: string; searchUrl: string; manageUrl: string };
  payment_reminder: { name: string; route: string; amount: string; reference: string; hoursLeft: string; matchUrl: string };
  booking_cancelled_sender: { name: string; route: string; reference: string; hours: string; searchUrl: string };
  booking_cancelled_traveller: { name: string; route: string; reference: string; hours: string; matchUrl: string };
  dropoff_reminder_sender: { name: string; route: string; reference: string; flightDate: string; matchUrl: string };
  dropoff_reminder_traveller: { name: string; route: string; reference: string; flightDate: string; matchUrl: string };
  handover_required: { name: string; route: string; handoverType: string; matchUrl: string };
  delivery_confirmed: { name: string; route: string; releaseDate: string; matchUrl: string };
  dispute_opened: { name: string; route: string; matchUrl: string };
  dispute_resolved: { name: string; route: string; outcome: string; notes: string; matchUrl: string };
  account_suspended: { name: string; reason: string };
  two_step_reset: { name: string; reason: string; loginUrl: string };
  support_ticket_received: { name: string; reference: string; subject: string; ticketUrl: string };
  support_reply: { name: string; reference: string; subject: string; reply: string; ticketUrl: string };
  support_team_alert: { kind: string; reference: string; topic: string; member: string; email: string; subject: string; booking: string; message: string; adminUrl: string };
  account_deleted: { name: string };
  cancellation_requested: { name: string; other: string; reference: string; route: string; reason: string; details: string; bookingUrl: string };
  cancellation_team_alert: { reference: string; route: string; requester: string; role: string; reason: string; details: string; amount: string; flight: string; adminUrl: string };
  cancellation_approved: { name: string; reference: string; route: string; outcome: string; note: string; bookingUrl: string };
  cancellation_refused: { name: string; reference: string; route: string; note: string; bookingUrl: string };
  business_enquiry: { company: string; contactName: string; email: string; phone: string; country: string; routes: string; frequency: string; items: string; message: string; adminUrl: string };
  followed_trip: { name: string; traveller: string; route: string; details: string; tripUrl: string; manageUrl: string };
  admin_daily_summary: { name: string; date: string; urgent: string; yesterday: string; waiting: string; adminUrl: string };
  enquiry_received: { name: string; company: string; liveUrl: string };
  city_request_received: { route: string; liveUrl: string };
  city_route_open: { route: string; routeUrl: string };
  recipient_tracking: { name: string; senderName: string; route: string; code: string; trackUrl: string };
  admin_email_changed: { name: string; oldEmail: string; newEmail: string; reason: string };
};

export type EmailTemplate = keyof EmailTemplateData;

export const EMAIL_TEMPLATES = [
  "welcome",
  "confirm_email",
  "account_exists",
  "password_reset",
  "kyc_submitted",
  "kyc_approved",
  "kyc_rejected",
  "match_created",
  "booking_request",
  "request_accepted",
  "request_declined",
  "request_expired",
  "payment_instructions",
  "match_paid_escrow",
  "payment_reported",
  "payment_released",
  "payouts_due",
  "payout_sent",
  "payment_reminder",
  "route_alert",
  "chat_unread",
  "booking_cancelled_sender",
  "booking_cancelled_traveller",
  "dropoff_reminder_sender",
  "dropoff_reminder_traveller",
  "handover_required",
  "delivery_confirmed",
  "dispute_opened",
  "dispute_resolved",
  "account_suspended",
  "two_step_reset",
  "support_ticket_received",
  "support_reply",
  "support_team_alert",
  "account_deleted",
  "cancellation_requested",
  "cancellation_team_alert",
  "cancellation_approved",
  "cancellation_refused",
  "recipient_tracking",
  "business_enquiry",
  "enquiry_received",
  "city_request_received",
  "city_route_open",
  "admin_daily_summary",
  "followed_trip",
  "admin_email_changed",
] as const satisfies readonly EmailTemplate[];

export function isEmailTemplate(value: unknown): value is EmailTemplate {
  return typeof value === "string" && (EMAIL_TEMPLATES as readonly string[]).includes(value);
}
