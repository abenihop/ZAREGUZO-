import type { MatchView } from "@/lib/matches";

export type NextActionKey =
  | "answerRequests"
  | "awaitingAcceptance"
  | "pay"
  | "senderHandover"
  | "travellerDropOff"
  | "depart"
  | "deliver"
  | "kyc"
  | "checkingPayment"
  | "waitingPayment"
  | "onTheWay"
  | "collected"
  | "completed"
  | "dispute"
  | "allClear";

export type NextAction = { key: NextActionKey; n: number; tone: "amber" | "blue"; href: string };

const DAY = 86_400_000;
const soon = (m: MatchView, today: string) =>
  Boolean(m.trip && new Date(m.trip.flight_date).getTime() - new Date(today).getTime() <= 2 * DAY);

/**
 * The single most important thing a member should do today, for the dashboard banner.
 * Amber = something the member must do now (payment, a handover soon); blue = everything else.
 */
export function nextAction(opts: {
  role: "sender" | "traveler";
  asSender: MatchView[];
  asTraveller: MatchView[];
  kycApproved: boolean;
  today: string;
}): NextAction {
  const { role, asSender, asTraveller, kycApproved, today } = opts;
  const link = (list: MatchView[], anchor: string) =>
    list.length === 1 ? `/dashboard/matches/${list[0].id}#${anchor}` : list.every((m) => ["pending_traveller_approval", "pending_payment"].includes(m.status) && asTraveller.includes(m)) ? "#requests" : "#bookings";
  const make = (key: NextActionKey, list: MatchView[], anchor: string, tone: "amber" | "blue"): NextAction => ({ key, n: list.length, tone, href: link(list, anchor) });

  const toAnswer = asTraveller.filter((m) => m.status === "pending_traveller_approval");
  const awaiting = asSender.filter((m) => m.status === "pending_traveller_approval");
  const toPay = asSender.filter((m) => m.status === "pending_payment" && !m.payment?.sender_reported_paid_at);
  const senderHandover = asSender.filter((m) => m.status === "paid_escrow");
  const dropOff = asTraveller.filter((m) => m.status === "paid_escrow");
  const depart = asTraveller.filter((m) => m.status === "handed_to_traveler");
  const deliver = asTraveller.filter((m) => m.status === "in_transit");
  const disputes = [...asSender, ...asTraveller].filter((m) => m.status === "disputed");
  const checking = asSender.filter((m) => m.status === "pending_payment" && m.payment?.sender_reported_paid_at);
  const waiting = asTraveller.filter((m) => m.status === "pending_payment");
  const onTheWay = asSender.filter((m) => m.status === "handed_to_traveler" || m.status === "in_transit");
  const all = [...asSender, ...asTraveller];
  // Collected, payment still in escrow: the 24-hour dispute window is running.
  const collected = all.filter((m) => m.status === "delivered" && m.payment?.status === "held_in_escrow");
  // Paid out in the last 3 days: say so once, then the banner goes quiet.
  const since = new Date(new Date(today).getTime() - 3 * DAY).toISOString().slice(0, 10);
  const completed = all.filter((m) => m.status === "delivered" && m.payment?.status === "released" && (m.payment.released_at ?? "").slice(0, 10) >= since);

  // Things the member must do, most urgent first.
  if (toAnswer.length) return make("answerRequests", toAnswer, "review", "amber");
  if (toPay.length) return make("pay", toPay, "payment", "amber");
  if (dropOff.length) return make("travellerDropOff", dropOff, "handover", dropOff.some((m) => soon(m, today)) ? "amber" : "blue");
  if (senderHandover.length) return make("senderHandover", senderHandover, "contact", senderHandover.some((m) => soon(m, today)) ? "amber" : "blue");
  const departNow = depart.filter((m) => m.trip && m.trip.flight_date <= today);
  if (departNow.length) return make("depart", departNow, "handover", "amber");
  if (deliver.length) return make("deliver", deliver, "handover", "blue");
  if (!kycApproved) return { key: "kyc", n: 1, tone: "amber", href: "/dashboard/kyc" };
  // Nothing to do: say what is happening.
  if (disputes.length) return make("dispute", disputes, "dispute", "blue");
  if (checking.length) return make("checkingPayment", checking, "payment", "blue");
  if (awaiting.length) return make("awaitingAcceptance", awaiting, "review", "blue");
  if (waiting.length) return make("waitingPayment", waiting, "chat", "blue");
  if (depart.length) return make("depart", depart, "handover", "blue");
  if (onTheWay.length) return make("onTheWay", onTheWay, "handover", "blue");
  if (collected.length) return make("collected", collected, "timeline", "blue");
  if (completed.length) return make("completed", completed, "timeline", "blue");
  return { key: "allClear", n: 0, tone: "blue", href: role === "traveler" ? "/post/trip" : "/post/item" };
}
