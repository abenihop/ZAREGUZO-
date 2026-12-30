import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { notifyRecipient } from "./recipient-notify";
import { publicEnv } from "@/lib/env";
import { formatDate, formatKg, formatMoney } from "@/lib/format";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/dictionaries";
import { createTranslator } from "@/lib/i18n/translate";
import type { MatchRow } from "@/types/database";

/** Hours a traveller has to answer a booking request, and a sender to pay once accepted. */
export const REQUEST_WINDOW_HOURS = 48;

type Party = { id: string; email: string; full_name: string; preferred_language: string };

const DROP_OFF_LABEL: Record<string, string> = { en: "drop-off", am: "ማስረከብ" };
export type MatchContext = {
  matchId: string;
  flightDate: string;
  route: string;
  weightKg: string;
  price: string;
  matchUrl: string;
  sender: Party;
  traveller: Party;
  /** The booking row and the trip's space left, for request emails. */
  match: MatchRow;
  remainingKg: number;
};

/** Loads what the booking emails need, with the service role (server only). */
export async function loadContext(matchId: string): Promise<MatchContext | null> {
  const admin = createAdminClient();
  const { data: m } = await admin.from("matches").select("*").eq("id", matchId).maybeSingle();
  if (!m) return null;
  const [{ data: trip }, { data: users }] = await Promise.all([
    admin.from("trips").select("departure_city, destination_city, flight_date, remaining_kg").eq("id", m.trip_id).maybeSingle(),
    admin.from("users").select("id, email, full_name, preferred_language").in("id", [m.sender_id, m.traveler_id]),
  ]);
  const sender = users?.find((u) => u.id === m.sender_id);
  const traveller = users?.find((u) => u.id === m.traveler_id);
  if (!trip || !sender || !traveller) return null;
  return {
    matchId,
    flightDate: trip.flight_date,
    route: `${trip.departure_city} → ${trip.destination_city}`,
    weightKg: formatKg(m.agreed_weight_kg),
    price: formatMoney(m.agreed_price, m.currency),
    matchUrl: `${publicEnv.appUrl()}/dashboard/matches/${matchId}`,
    sender,
    traveller,
    match: m,
    remainingKg: Number(trip.remaining_kg),
  };
}

export type BookingEvent = "created" | "paid" | "delivered" | "dispute_opened";

/**
 * Emails both people on a booking. Never throws: a failed email must not
 * undo the action that triggered it (failures are logged in email_logs).
 */
export async function notifyBooking(matchId: string, event: BookingEvent, extra: { releaseAt?: Date } = {}) {
  try {
    const ctx = await loadContext(matchId);
    if (!ctx) return;
    const base = { route: ctx.route, matchUrl: ctx.matchUrl };
    await Promise.all(
      [ctx.sender, ctx.traveller].flatMap((p) => {
        const name = p.full_name.split(" ")[0] || p.full_name;
        const common = { to: p.email, userId: p.id };
        switch (event) {
          case "created":
            return [sendEmail({ ...common, template: "match_created", data: { ...base, name, weightKg: ctx.weightKg, price: ctx.price } })];
          case "paid":
            return [
              sendEmail({ ...common, template: "match_paid_escrow", data: { ...base, name, amount: ctx.price, labelUrl: `${ctx.matchUrl}/label` } }),
              sendEmail({ ...common, template: "handover_required", data: { ...base, name, handoverType: DROP_OFF_LABEL[p.preferred_language] ?? DROP_OFF_LABEL.en } }),
              ...(p.id === ctx.sender.id ? [notifyRecipient(matchId)] : []),
            ];
          case "delivered": {
            const releaseDate = formatDate((extra.releaseAt ?? new Date(Date.now() + 24 * 3600e3)).toISOString(), p.preferred_language === "am" ? "am" : "en");
            return [sendEmail({ ...common, template: "delivery_confirmed", data: { ...base, name, releaseDate } })];
          }
          case "dispute_opened":
            return [sendEmail({ ...common, template: "dispute_opened", data: { ...base, name } })];
        }
      }),
    );
  } catch (err) {
    console.error("[notifyBooking]", event, err);
  }
}

export type PayToAccount = { label: string; details: string; notes: string | null };

/** Emails the sender how to pay: amount, reference and the matching payment details. */
export async function sendPaymentInstructions(input: {
  matchId: string;
  method: "bank_transfer" | "telebirr" | "cash";
  reference: string;
  amount: string;
  accounts: PayToAccount[];
}) {
  try {
    const ctx = await loadContext(input.matchId);
    if (!ctx || input.accounts.length === 0) return;
    const p = ctx.sender;
    const locale = isLocale(p.preferred_language) ? p.preferred_language : "en";
    const t = createTranslator(getMessages(locale));
    const details = input.accounts
      .map((a) => [a.label, a.details, a.notes].filter(Boolean).join("\n"))
      .join("\n\n");
    await sendEmail({
      template: "payment_instructions",
      to: p.email,
      userId: p.id,
      locale,
      data: {
        name: p.full_name.split(" ")[0] || p.full_name,
        route: ctx.route,
        amount: input.amount,
        method: t(`match.payment.methods.${input.method}`),
        reference: input.reference,
        details,
        matchUrl: ctx.matchUrl,
      },
    });
  } catch (err) {
    console.error("[sendPaymentInstructions]", err);
  }
}

/** Tells every active admin that a sender says they've paid (never throws). */
export async function notifyPaymentReported(input: { matchId: string; method: string; amount: string; reference: string; note: string | null }) {
  try {
    const ctx = await loadContext(input.matchId);
    if (!ctx) return;
    const admin = createAdminClient();
    const { data: admins } = await admin.from("users").select("id, email, full_name, preferred_language").eq("role", "admin").eq("account_status", "active");
    await Promise.all(
      (admins ?? []).map((a) => {
        const locale = isLocale(a.preferred_language) ? a.preferred_language : "en";
        const t = createTranslator(getMessages(locale));
        return sendEmail({
          template: "payment_reported",
          to: a.email,
          userId: a.id,
          locale,
          data: {
            name: a.full_name.split(" ")[0] || a.full_name,
            reference: input.reference,
            route: ctx.route,
            amount: input.amount,
            method: t(`match.payment.methods.${input.method as "bank_transfer"}`),
            sender: ctx.sender.full_name,
            note: input.note || "—",
            matchUrl: ctx.matchUrl,
          },
        });
      }),
    );
  } catch (err) {
    console.error("[notifyPaymentReported]", err);
  }
}

export type RequestEvent = "requested" | "accepted" | "declined";

/**
 * Booking request emails: the traveller hears about a new request; the
 * sender hears the answer. In each reader's language. Never throws.
 */
export async function notifyRequest(matchId: string, event: RequestEvent, paymentHours: number) {
  try {
    const ctx = await loadContext(matchId);
    if (!ctx) return;
    const m = ctx.match;
    const to = event === "requested" ? ctx.traveller : ctx.sender;
    const locale = isLocale(to.preferred_language) ? to.preferred_language : "en";
    const t = createTranslator(getMessages(locale));
    const first = (p: Party) => p.full_name.split(" ")[0] || p.full_name;
    const kg = (n: number | null) => formatKg(Number(n ?? 0));
    const money = (n: number | null) => formatMoney(Number(n ?? 0), m.currency);
    const base = { to: to.email, userId: to.id, locale };
    if (event === "requested") {
      const asked = Number(m.requested_weight_kg ?? m.agreed_weight_kg);
      await sendEmail({
        ...base,
        template: "booking_request",
        data: {
          name: first(to),
          sender: first(ctx.sender),
          route: ctx.route,
          weightKg: kg(asked),
          price: money(m.requested_price ?? m.agreed_price),
          spaceNote:
            asked > ctx.remainingKg
              ? t("match.request.email.overSpace", { remaining: formatKg(ctx.remainingKg) })
              : t("match.request.email.spaceLeft", { remaining: formatKg(ctx.remainingKg) }),
          hours: String(REQUEST_WINDOW_HOURS),
          matchUrl: `${ctx.matchUrl}#review`,
        },
      });
    } else if (event === "accepted") {
      const changed = Number(m.requested_weight_kg) !== Number(m.agreed_weight_kg) || Number(m.requested_price) !== Number(m.agreed_price);
      await sendEmail({
        ...base,
        template: "request_accepted",
        data: {
          name: first(to),
          traveller: first(ctx.traveller),
          route: ctx.route,
          weightKg: ctx.weightKg,
          price: ctx.price,
          changeNote: changed
            ? t("match.request.email.changed", {
                askedKg: kg(m.requested_weight_kg),
                askedPrice: money(m.requested_price),
                kg: ctx.weightKg,
                price: ctx.price,
              })
            : "",
          hours: String(paymentHours),
          matchUrl: `${ctx.matchUrl}#payment`,
        },
      });
    } else {
      await sendEmail({
        ...base,
        template: "request_declined",
        data: {
          name: first(to),
          traveller: first(ctx.traveller),
          route: ctx.route,
          reasonLine: m.decline_reason ? t("match.request.email.reason", { reason: m.decline_reason }) : "",
          searchUrl: `${publicEnv.appUrl()}/live-journeys`,
        },
      });
    }
  } catch (err) {
    console.error("[notifyRequest]", event, err);
  }
}
