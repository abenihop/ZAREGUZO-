"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveUserWithRole, getCurrentUser } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { SITE } from "@/lib/site";
import { createTranslator, type MessageKey } from "@/lib/i18n/translate";
import { getMessages } from "@/lib/i18n/dictionaries";
import { formatDate, formatMoney } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { cityName } from "@/components/journeys/JourneyCard";
import { ALL_CANCEL_REASONS, needsDetails } from "@/lib/cancellations/reasons";

/**
 * Cancellation requests for paid bookings. The database decides who may ask,
 * withdraw or decide, and moves the money; these actions validate input and
 * send the emails.
 */
export type CancelResult = { ok: true } | { ok: false; error: string };

function fail(e: unknown): CancelResult {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "invalid" };
  const msg = e && typeof e === "object" && "message" in e ? String(e.message) : "";
  for (const code of ["not_cancellable", "already_requested", "too_many", "details_required", "not_pending"]) {
    if (msg.includes(code)) return { ok: false, error: code };
  }
  return { ok: false, error: msg || "generic" };
}

type Party = { id: string; email: string; full_name: string; preferred_language: string | null };

/** Booking context for emails: both members, route, flight date and payment. */
async function context(matchId: string) {
  const admin = createAdminClient();
  const { data: m } = await admin.from("matches").select("id, sender_id, traveler_id, trip_id").eq("id", matchId).single();
  if (!m) return null;
  const [{ data: users }, { data: trip }, { data: pay }] = await Promise.all([
    admin.from("users").select("id, email, full_name, preferred_language").in("id", [m.sender_id, m.traveler_id]),
    admin.from("trips").select("departure_city, destination_city, flight_date").eq("id", m.trip_id).single(),
    admin.from("payments").select("amount, currency, refund_amount").eq("match_id", matchId).maybeSingle(),
  ]);
  const byId = new Map((users ?? []).map((u) => [u.id, u as Party]));
  return {
    m,
    sender: byId.get(m.sender_id),
    traveller: byId.get(m.traveler_id),
    trip,
    pay,
    reference: ManualPaymentProvider.referenceFor(matchId),
    bookingUrl: `${publicEnv.appUrl()}/dashboard/matches/${matchId}`,
  };
}

const lang = (u: Party) => (u.preferred_language === "am" ? "am" : "en") as "en" | "am";
const first = (name: string) => name.split(" ")[0] || name;
const short = (name: string) => {
  const [a, b] = name.split(" ");
  return b ? `${a} ${b[0]}.` : a;
};
function route(locale: "en" | "am", trip: { departure_city: string; destination_city: string } | null) {
  if (!trip) return "";
  const t = createTranslator(getMessages(locale));
  return `${cityName(t, trip.departure_city)} → ${cityName(t, trip.destination_city)}`;
}

const requestSchema = z.object({
  matchId: z.guid(),
  reason: z.enum(ALL_CANCEL_REASONS),
  details: z.string().trim().max(1000, "too_long").optional().default(""),
});

export async function requestCancellation(input: z.input<typeof requestSchema>): Promise<CancelResult> {
  try {
    const user = await getCurrentUser();
    if (!user?.profile || user.profile.account_status !== "active") return { ok: false, error: "login" };
    const d = requestSchema.parse(input);
    if (needsDetails(d.reason) && d.details.length < 5) return { ok: false, error: "details_required" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("request_cancellation", { p_match: d.matchId, p_reason: d.reason, p_details: d.details || null });
    if (error) throw error;

    after(async () => {
      const c = await context(d.matchId);
      if (!c?.sender || !c.traveller) return;
      const asker = user.id === c.sender.id ? c.sender : c.traveller;
      const other = asker.id === c.sender.id ? c.traveller : c.sender;
      const locale = lang(other);
      const t = createTranslator(getMessages(locale));
      await sendEmail({
        template: "cancellation_requested",
        to: other.email,
        userId: other.id,
        locale,
        data: {
          name: first(other.full_name),
          other: short(asker.full_name),
          reference: c.reference,
          route: route(locale, c.trip),
          reason: t(`cancel.reasons.${d.reason}` as MessageKey),
          details: d.details ? ` · "${d.details}"` : "",
          bookingUrl: c.bookingUrl,
        },
      });
      const en = createTranslator(getMessages("en"));
      await sendEmail({
        template: "cancellation_team_alert",
        to: SITE.email,
        locale: "en",
        data: {
          reference: c.reference,
          route: route("en", c.trip),
          requester: asker.full_name,
          role: asker.id === c.sender.id ? "sender" : "traveller",
          reason: en(`cancel.reasons.${d.reason}` as MessageKey),
          details: d.details ? ` · "${d.details}"` : "",
          amount: c.pay ? formatMoney(Number(c.pay.amount), c.pay.currency, "en") : "",
          flight: c.trip ? `Flight ${formatDate(c.trip.flight_date, "en")}` : "",
          adminUrl: `${publicEnv.appUrl()}/admin/cancellations`,
        },
      });
    });
    revalidatePath(`/dashboard/matches/${d.matchId}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function withdrawCancellation(requestId: string, matchId: string): Promise<CancelResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("withdraw_cancellation", { p_request: z.guid().parse(requestId) });
    if (error) throw error;
    revalidatePath(`/dashboard/matches/${z.guid().parse(matchId)}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const decideSchema = z.object({
  requestId: z.guid(),
  approve: z.boolean(),
  refund: z.number().positive().nullable().optional(),
  note: z.string().trim().max(1000).optional().default(""),
});

export async function decideCancellation(input: z.input<typeof decideSchema>): Promise<CancelResult> {
  try {
    if (!(await getActiveUserWithRole("admin"))) return { ok: false, error: "Only administrators can do this." };
    const d = decideSchema.parse(input);
    if (!d.approve && d.note.length < 5) return { ok: false, error: "Give the members a reason for refusing (at least 5 characters)." };
    const supabase = await createClient();
    const { data: req } = await supabase.from("cancellation_requests").select("match_id").eq("id", d.requestId).single();
    const { data, error } = await supabase.rpc("admin_decide_cancellation", {
      p_request: d.requestId,
      p_approve: d.approve,
      p_refund: d.approve ? (d.refund ?? null) : null,
      p_note: d.note || null,
    });
    if (error) throw error;
    const res = data as { approved: boolean; refund?: number; kept?: number };
    // TODO(payments): with a gateway, refund res.refund to the sender here (partial refunds leave res.kept for the traveller payout).

    if (req) {
      after(async () => {
        const c = await context(req.match_id);
        if (!c?.sender || !c.traveller || !c.pay) return;
        for (const u of [c.sender, c.traveller]) {
          const locale = lang(u);
          const t = createTranslator(getMessages(locale));
          const money = (n: number) => formatMoney(n, c.pay!.currency, locale);
          const base = { name: first(u.full_name), reference: c.reference, route: route(locale, c.trip), bookingUrl: c.bookingUrl };
          if (res.approved) {
            const refund = Number(res.refund ?? 0);
            const kept = Number(res.kept ?? 0);
            const isSender = u.id === c.sender.id;
            const outcome = isSender
              ? kept > 0
                ? t("cancel.email.senderPartial", { refund: money(refund), kept: money(kept) })
                : t("cancel.email.senderFull", { refund: money(refund) })
              : kept > 0
                ? t("cancel.email.travellerPartial", { kept: money(kept) })
                : t("cancel.email.travellerFull");
            await sendEmail({
              template: "cancellation_approved",
              to: u.email,
              userId: u.id,
              locale,
              data: { ...base, outcome, note: d.note ? `\n${t("cancel.email.note", { note: d.note })}` : "" },
            });
          } else {
            await sendEmail({ template: "cancellation_refused", to: u.email, userId: u.id, locale, data: { ...base, note: d.note } });
          }
        }
      });
      revalidatePath(`/dashboard/matches/${req.match_id}`);
    }
    revalidatePath("/admin/cancellations");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
