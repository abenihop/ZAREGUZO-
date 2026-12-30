import type { Translator } from "@/lib/i18n/translate";
import type { MessageKey } from "@/lib/i18n/translate";
import { cityName } from "@/components/journeys/JourneyCard";
import type { NotificationRow } from "@/types/database";

export type NotificationView = Pick<NotificationRow, "id" | "type" | "title" | "body" | "link" | "is_read" | "created_at" | "metadata">;

const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

/** "London → Addis Ababa" in the reader's language. */
function route(t: Translator, r: unknown) {
  return s(r)
    .split(" → ")
    .map((c) => (c ? cityName(t, c) : c))
    .join(" → ");
}

/** Title and body in the reader's language, from the type and its details (falls back to the stored English text). */
export function notificationText(t: Translator, n: NotificationView): { title: string; body: string } {
  const m = n.metadata ?? {};
  const name = s(m.name);
  const r = route(t, m.route);
  const k = (key: string) => `notifications.types.${key}` as MessageKey;
  switch (n.type) {
    case "kyc_approved":
      return { title: t(k("kycApproved")), body: t(k("kycApprovedBody")) };
    case "kyc_rejected":
      return { title: t(k("kycRejected")), body: s(m.reason) || t(k("kycRejectedBody")) };
    case "new_match":
      return { title: name ? t(k("newMatch"), { name }) : t(k("newMatchPlain")), body: r };
    case "payment_held":
      return m.role === "sender"
        ? { title: t(k("paymentHeldSender")), body: t(k("paymentHeldSenderBody"), { route: r }) }
        : { title: t(k("paymentHeld")), body: t(k("paymentHeldBody"), { route: r }) };
    case "handed":
      return { title: t(k("handed"), { name }), body: r };
    case "delivered":
      return { title: t(k("delivered")), body: r };
    case "collection_photo":
      return { title: t(k("collectionPhoto")), body: r };
    case "payment_released":
      return { title: t(k("paymentReleased")), body: r };
    case "payout_paid":
      return { title: t(k("payoutPaid")), body: t(k("payoutPaidBody"), { reference: s(m.reference) }) };
    case "new_message": {
      const count = Number(m.count ?? 1);
      return { title: count > 1 ? t(k("newMessages"), { name, n: String(count) }) : t(k("newMessage"), { name }), body: n.body };
    }
    case "dispute_opened":
      return { title: t(k("disputeOpened")), body: t(k("disputeOpenedBody"), { route: r }) };
    case "dispute_resolved":
      return { title: t(k("disputeResolved")), body: t(`match.dispute.outcomes.${s(m.outcome) || "closed"}` as MessageKey) };
    case "booking_request":
      return { title: t(k("bookingRequest"), { name }), body: t(k("bookingRequestBody"), { route: r, kg: s(m.kg) }) };
    case "request_accepted":
      return { title: t(k("requestAccepted"), { name }), body: t(k("requestAcceptedBody"), { route: r }) };
    case "request_declined":
      return { title: t(k("requestDeclined"), { name }), body: t(k("requestDeclinedBody"), { route: r }) };
    case "request_expired":
      return { title: t(k("requestExpired")), body: r };
    case "request_withdrawn":
      return { title: t(k("requestWithdrawn"), { name }), body: r };
    case "booking_cancelled":
      return { title: t(k("bookingCancelled")), body: r };
    case "trip_posted":
      return { title: t(k("tripPosted"), { name }), body: r };
    case "route_alert": {
      const count = Number(m.count ?? 1);
      return { title: count > 1 ? t(k("routeAlerts"), { n: String(count) }) : t(k("routeAlert")), body: r };
    }
    default:
      return { title: n.title, body: n.body };
  }
}

/** "Just now", "5m ago", "3h ago", "2d ago", then the date. */
export function relativeTime(t: Translator, iso: string, locale: string, now = Date.now()) {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return t("notifications.timeJustNow");
  if (mins < 60) return t("notifications.timeMinutes", { n: String(mins) });
  const hours = Math.round(mins / 60);
  if (hours < 24) return t("notifications.timeHours", { n: String(hours) });
  const days = Math.round(hours / 24);
  if (days < 7) return t("notifications.timeDays", { n: String(days) });
  return new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { day: "numeric", month: "short" }).format(new Date(iso));
}

/** Fired after marking things read, so the bell updates at once. */
export const NOTIFICATIONS_CHANGED = "zg:notifications-changed";

/** Only links inside the site. */
export const safeLink = (link: string | null | undefined) => (link && link.startsWith("/") && !link.startsWith("//") ? link : "/dashboard");
