import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { formatDate } from "@/lib/format";

type Count = PromiseLike<{ count: number | null }>;

/**
 * Once a day: one email to each admin with the last 24 hours' activity and
 * what's waiting for the team. Skipped on a completely quiet day, and never
 * sent twice within 20 hours.
 */
export async function sendAdminDailySummary() {
  const admin = createAdminClient();
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();

  const { count: recent } = await admin
    .from("email_logs")
    .select("id", { count: "exact", head: true })
    .eq("template", "admin_daily_summary")
    .eq("status", "sent")
    .gte("created_at", new Date(Date.now() - 20 * 3600e3).toISOString());
  if ((recent ?? 0) > 0) return { sent: 0, skipped: "already_sent" };

  const n = async (q: Count) => (await q).count ?? 0;
  const head = { count: "exact" as const, head: true };
  const [signups, bookings, paid, delivered, released, cancelled, kyc, toCheck, disputes, enquiries, unpaid, oldDisputes] = await Promise.all([
    n(admin.from("users").select("id", head).gte("created_at", since)),
    n(admin.from("matches").select("id", head).gte("created_at", since)),
    n(admin.from("payments").select("id", head).gte("held_at", since)),
    n(admin.from("handovers").select("id", head).eq("handover_type", "collection").gte("handover_at", since)),
    n(admin.from("payments").select("id", head).eq("status", "released").gte("released_at", since)),
    n(admin.from("matches").select("id", head).eq("status", "cancelled").gte("updated_at", since)),
    n(admin.from("users").select("id", head).eq("kyc_status", "pending")),
    n(admin.from("payments").select("id", head).eq("status", "pending").not("sender_reported_paid_at", "is", null)),
    n(admin.from("disputes").select("id", head).in("status", ["open", "under_review"])),
    n(admin.from("business_enquiries").select("id", head).eq("status", "new")),
    n(admin.from("matches").select("id", head).eq("status", "pending_payment")),
    n(admin.from("disputes").select("id", head).in("status", ["open", "under_review"]).lte("opened_at", since)),
  ]);

  // Payouts: released payments with no payout recorded yet (and those waiting 3+ days).
  const [allReleased, payoutsMade, { data: oldReleased }] = await Promise.all([
    n(admin.from("payments").select("id", head).eq("status", "released")),
    n(admin.from("payouts").select("id", head)),
    admin.from("payments").select("id").eq("status", "released").lte("released_at", new Date(Date.now() - 3 * 86_400_000).toISOString()).limit(500),
  ]);
  const toPay = Math.max(0, allReleased - payoutsMade);
  const [cancelRequests, support, oldSupport, cityAsks] = await Promise.all([
    n(admin.from("cancellation_requests").select("id", head).eq("status", "pending")),
    n(admin.from("support_tickets").select("id", head).eq("status", "open")),
    n(admin.from("support_tickets").select("id", head).eq("status", "open").lte("last_message_at", since)),
    n(admin.from("city_requests").select("id", head).gte("created_at", since)),
  ]);
  const oldIds = (oldReleased ?? []).map((p) => p.id);
  const oldPaid = oldIds.length ? await n(admin.from("payouts").select("id", head).in("payment_id", oldIds)) : 0;
  const oldToPay = oldIds.length - oldPaid;

  const activity = signups + bookings + paid + delivered + released + cancelled + cityAsks;
  const waiting = kyc + toCheck + disputes + enquiries + toPay + support + cancelRequests;
  if (activity + waiting + unpaid === 0) return { sent: 0, skipped: "quiet_day" };

  const urgent: string[] = [];
  if (toCheck) urgent.push(`${toCheck} payment${toCheck === 1 ? "" : "s"} reported by senders and waiting to be checked`);
  if (cancelRequests) urgent.push(`${cancelRequests} cancellation request${cancelRequests === 1 ? "" : "s"} waiting for a decision`);
  if (oldDisputes) urgent.push(`${oldDisputes} dispute${oldDisputes === 1 ? "" : "s"} open for more than a day`);
  if (oldSupport) urgent.push(`${oldSupport} support request${oldSupport === 1 ? "" : "s"} waiting more than a day for a reply`);
  if (kyc >= 5) urgent.push(`${kyc} ID checks waiting`);
  if (oldToPay) urgent.push(`${oldToPay} traveller payout${oldToPay === 1 ? "" : "s"} released 3+ days ago and not yet recorded as paid`);

  const line = (label: string, v: number) => `• ${label}: ${v}`;
  const data = {
    date: formatDate(new Date().toISOString(), "en", false),
    urgent: urgent.length ? `⚠️ Needs attention today:\n${urgent.map((u) => `• ${u}`).join("\n")}` : "✅ Nothing urgent today.",
    yesterday: [
      line("New members", signups),
      line("Bookings made", bookings),
      line("Payments received (into escrow)", paid),
      line("Parcels collected", delivered),
      line("Payments released to travellers", released),
      line("Bookings cancelled", cancelled),
      line("New city requests", cityAsks),
    ].join("\n"),
    waiting: [
      line("ID checks to review", kyc),
      line("Payments to check", toCheck),
      line("Traveller payouts to make", toPay),
      line("Cancellation requests", cancelRequests),
      line("Open disputes", disputes),
      line("Support requests waiting for a reply", support),
      line("New business enquiries", enquiries),
      line("Bookings waiting for payment", unpaid),
    ].join("\n"),
    adminUrl: `${publicEnv.appUrl()}/admin`,
  };

  const { data: admins } = await admin
    .from("users")
    .select("id, email, full_name")
    .eq("role", "admin")
    .eq("account_status", "active")
    .eq("email_admin_summary", true);
  let sent = 0;
  for (const a of admins ?? []) {
    const r = await sendEmail({
      template: "admin_daily_summary",
      to: a.email,
      userId: a.id,
      locale: "en",
      data: { ...data, name: (a.full_name || "").split(" ")[0] || "there" },
    });
    if (r.ok) sent++;
  }
  return { sent, activity, waiting, urgent: urgent.length };
}
