import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { formatMoney } from "@/lib/format";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/translate";
import { ManualPaymentProvider } from "./manual-provider";

/**
 * Releases every payment that is due (collected 24h+ ago, no open dispute).
 * The database decides what is due and re-checks each release.
 * TODO(payments): with a gateway, trigger each traveller payout here.
 */
export async function releaseDuePayments() {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("release_due_payments", { p_limit: 200 });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.payment_id);
}

/**
 * Emails each traveller whose payment was released and not yet notified, and
 * sends admins one list of payouts to make by hand. Safe to run repeatedly:
 * a payment is only marked notified once its traveller email has gone out.
 */
export async function notifyReleasedPayments(opts: { notifyAdmins?: boolean } = {}) {
  const admin = createAdminClient();
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data: due } = await admin
    .from("payments")
    .select("id, match_id, payee_id, amount, platform_fee, currency")
    .eq("status", "released")
    .is("release_notified_at", null)
    .gte("released_at", since)
    .limit(200);
  if (!due?.length) return { notified: 0 };

  const matchIds = due.map((p) => p.match_id);
  const payees = [...new Set(due.map((p) => p.payee_id))];
  const [{ data: matches }, { data: people }, { data: payouts }] = await Promise.all([
    admin.from("matches").select("id, trips(departure_city, destination_city)").in("id", matchIds),
    admin.from("users").select("id, email, full_name, preferred_language").in("id", payees),
    admin.from("payout_details").select("user_id, method, currency, account_name, details").in("user_id", payees),
  ]);
  const app = publicEnv.appUrl();
  const lines: string[] = [];
  let notified = 0;

  for (const p of due) {
    const traveller = people?.find((u) => u.id === p.payee_id);
    const m = matches?.find((x) => x.id === p.match_id);
    const trip = (Array.isArray(m?.trips) ? m?.trips[0] : m?.trips) as { departure_city: string; destination_city: string } | null | undefined;
    const route = trip ? `${trip.departure_city} → ${trip.destination_city}` : "";
    const amount = formatMoney(Number(p.amount) - Number(p.platform_fee), p.currency);
    const reference = ManualPaymentProvider.referenceFor(p.match_id);
    if (!traveller) continue;
    const payout = payouts?.find((x) => x.user_id === traveller.id);
    const locale = isLocale(traveller.preferred_language) ? traveller.preferred_language : "en";
    const t = createTranslator(getMessages(locale));
    const payoutLine = payout
      ? t("payout.emailHave", { method: t(`match.payment.methods.${payout.method as "bank_transfer"}`), currency: payout.currency })
      : t("payout.emailMissing");
    const sent = await sendEmail({
      to: traveller.email,
      userId: traveller.id,
      locale,
      template: "payment_released",
      data: {
        name: traveller.full_name.split(" ")[0] || traveller.full_name,
        route,
        amount,
        reference,
        payoutLine,
        payoutUrl: `${app}/dashboard/payout`,
      },
    });
    if (!sent.ok) continue; // try again on the next run
    await admin.from("payments").update({ release_notified_at: new Date().toISOString() }).eq("id", p.id);
    notified += 1;
    lines.push(
      `${reference} · ${traveller.full_name} · ${amount} · ${route}\n` +
        (payout
          ? `Pay to (${payout.method === "telebirr" ? "telebirr" : "bank transfer"}, ${payout.currency}): ${payout.account_name}\n${payout.details}`
          : "No payout details yet: the traveller has been asked to add them."),
    );
  }

  if (opts.notifyAdmins !== false && lines.length) {
    const { data: admins } = await admin.from("users").select("id, email, full_name").eq("role", "admin").eq("account_status", "active");
    await Promise.all(
      (admins ?? []).map((a) =>
        sendEmail({
          to: a.email,
          userId: a.id,
          template: "payouts_due",
          data: {
            name: a.full_name.split(" ")[0] || a.full_name,
            count: String(lines.length),
            list: lines.join("\n\n"),
            adminUrl: `${app}/admin/matches?status=delivered`,
          },
        }),
      ),
    );
  }
  return { notified };
}
