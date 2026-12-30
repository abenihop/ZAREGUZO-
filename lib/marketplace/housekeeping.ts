import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { loadContext, REQUEST_WINDOW_HOURS } from "./notify";
import { notifyRouteAlerts } from "@/lib/route-alerts/notify";
import { notifyUnreadChats } from "./chat-emails";
import { sendText } from "@/lib/text/send";

/** Unpaid bookings are cancelled this many hours after the traveller accepts; the reminder goes at half time. */
export const PAYMENT_WINDOW_HOURS = 24;

type Result = { trips_completed: number; cancelled: string[]; expired_requests?: string[]; payment_reminders: string[]; dropoff_reminders: string[]; payment_hours: number };

const first = (name: string) => name.split(" ")[0] || name;

/** Removes recipients' collection photos 180 days after collection (files first, then rows). */
async function purgeDeliveryPhotos() {
  const admin = createAdminClient();
  const { data } = await admin.rpc("delivery_photos_due");
  const due = (data ?? []).slice(0, 200);
  if (!due.length) return;
  const { error } = await admin.storage.from("handover-photos").remove(due.map((p) => p.path));
  if (error) throw error;
  await admin.from("delivery_photos").delete().in("id", due.map((p) => p.id));
}

/**
 * Closes past trips, cancels unpaid bookings and sends reminders. The
 * database picks each booking once; emails are sent here and never throw.
 */
export async function runHousekeeping() {
  const { data, error } = await createAdminClient().rpc("run_housekeeping", { p_payment_hours: PAYMENT_WINDOW_HOURS, p_request_hours: REQUEST_WINDOW_HOURS });
  if (error) throw new Error(error.message);
  const r = data as unknown as Result;
  await createAdminClient().rpc("purge_old_enquiries").then(() => undefined, (e) => console.error("[housekeeping] enquiry purge failed", e));
  await createAdminClient().rpc("purge_old_city_requests").then(() => undefined, (e) => console.error("[housekeeping] city request purge failed", e));
  await createAdminClient().rpc("purge_old_recipients").then(() => undefined, (e) => console.error("[housekeeping] recipient purge failed", e));
  await createAdminClient().rpc("purge_old_notifications").then(() => undefined, (e) => console.error("[housekeeping] notification purge failed", e));
  // Closed support requests are kept for 2 years, then deleted.
  await createAdminClient()
    .from("support_tickets")
    .delete()
    .eq("status", "closed")
    .lt("closed_at", new Date(Date.now() - 730 * 86_400_000).toISOString())
    .then(({ error }) => error && console.error("[housekeeping] support purge failed", error));
  await purgeDeliveryPhotos().catch((e) => console.error("[housekeeping] delivery photo purge failed", e));
  const app = publicEnv.appUrl();
  let emails = 0;

  const each = async (ids: string[], fn: (ctx: NonNullable<Awaited<ReturnType<typeof loadContext>>>, reference: string) => Promise<unknown>[]) => {
    for (const id of ids) {
      try {
        const ctx = await loadContext(id);
        if (!ctx) continue;
        const sent = await Promise.all(fn(ctx, ManualPaymentProvider.referenceFor(id)));
        emails += sent.length;
      } catch (e) {
        console.error("[housekeeping] email failed", id, e);
      }
    }
  };

  const hours = String(r.payment_hours);
  const left = String(Math.round(r.payment_hours / 2));

  await each(r.payment_reminders, (ctx, reference) => [
    sendEmail({ template: "payment_reminder", to: ctx.sender.email, userId: ctx.sender.id, data: { name: first(ctx.sender.full_name), route: ctx.route, amount: ctx.price, reference, hoursLeft: left, matchUrl: ctx.matchUrl } }),
  ]);
  await each(r.cancelled, (ctx, reference) => [
    sendEmail({ template: "booking_cancelled_sender", to: ctx.sender.email, userId: ctx.sender.id, data: { name: first(ctx.sender.full_name), route: ctx.route, reference, hours, searchUrl: `${app}/live-journeys` } }),
    sendEmail({ template: "booking_cancelled_traveller", to: ctx.traveller.email, userId: ctx.traveller.id, data: { name: first(ctx.traveller.full_name), route: ctx.route, reference, hours, matchUrl: ctx.matchUrl } }),
  ]);
  await each(r.expired_requests ?? [], (ctx) => [
    sendEmail({ template: "request_expired", to: ctx.sender.email, userId: ctx.sender.id, data: { name: first(ctx.sender.full_name), route: ctx.route, hours: String(REQUEST_WINDOW_HOURS), searchUrl: `${app}/live-journeys` } }),
  ]);
  await each(r.dropoff_reminders, (ctx, reference) => [
    sendEmail({ template: "dropoff_reminder_sender", to: ctx.sender.email, userId: ctx.sender.id, data: { name: first(ctx.sender.full_name), route: ctx.route, reference, flightDate: formatDate(ctx.flightDate, ctx.sender.preferred_language === "am" ? "am" : "en"), matchUrl: ctx.matchUrl } }),
    sendEmail({ template: "dropoff_reminder_traveller", to: ctx.traveller.email, userId: ctx.traveller.id, data: { name: first(ctx.traveller.full_name), route: ctx.route, reference, flightDate: formatDate(ctx.flightDate, ctx.traveller.preferred_language === "am" ? "am" : "en"), matchUrl: ctx.matchUrl } }),
  ]);

  // Text reminders for members who turned them on (skipped until a provider is connected).
  let texts = 0;
  const textEach = async (ids: string[], fn: (ctx: NonNullable<Awaited<ReturnType<typeof loadContext>>>, reference: string) => Promise<{ status: string }>[]) => {
    for (const id of ids) {
      try {
        const ctx = await loadContext(id);
        if (!ctx) continue;
        const r = await Promise.all(fn(ctx, ManualPaymentProvider.referenceFor(id)));
        texts += r.filter((x) => x.status === "sent").length;
      } catch (e) {
        console.error("[housekeeping] text failed", id, e);
      }
    }
  };
  await textEach(r.dropoff_reminders, (ctx, reference) => [
    sendText({ userId: ctx.traveller.id, template: "dropoff_reminder_traveller", data: { route: ctx.route, reference, flightDate: formatDate(ctx.flightDate, ctx.traveller.preferred_language === "am" ? "am" : "en", false), url: ctx.matchUrl } }),
    sendText({ userId: ctx.sender.id, template: "dropoff_reminder_sender", data: { route: ctx.route, reference, flightDate: formatDate(ctx.flightDate, ctx.sender.preferred_language === "am" ? "am" : "en", false), url: ctx.matchUrl } }),
  ]);
  await textEach(r.payment_reminders, (ctx, reference) => [
    sendText({ userId: ctx.sender.id, template: "payment_reminder", data: { reference, hoursLeft: left, url: ctx.matchUrl } }),
  ]);

  // Route alerts: catch any matching trip not yet emailed (e.g. if the email right after posting failed).
  const { alertEmails } = await notifyRouteAlerts();
  // Backup for the 15-minute chat email job.
  const { chatEmails } = await notifyUnreadChats();

  return {
    alertEmails,
    chatEmails,
    tripsCompleted: r.trips_completed,
    cancelled: r.cancelled.length,
    expiredRequests: (r.expired_requests ?? []).length,
    paymentReminders: r.payment_reminders.length,
    dropoffReminders: r.dropoff_reminders.length,
    emails,
    texts,
  };
}
