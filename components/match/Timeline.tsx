import Link from "next/link";
import { ArrowRight, Check, CircleAlert, XCircle } from "lucide-react";
import type { Translator, MessageKey } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";
import { formatDate } from "@/lib/format";
import type { MatchStatus, PaymentStatus } from "@/types/database";

const ORDER: MatchStatus[] = ["pending_payment", "paid_escrow", "handed_to_traveler", "in_transit", "delivered"];
const STEPS = ["booked", "paid", "droppedOff", "inTransit", "delivered", "released"] as const;

export type TimelineProps = {
  t: Translator;
  locale: Locale;
  role: "sender" | "traveller" | "admin";
  status: MatchStatus;
  paymentStatus: PaymentStatus | null;
  createdAt: string;
  /** A booking request the traveller hasn't answered yet. */
  requested?: boolean;
  requestDeadline?: string;
  requestKg?: string;
  requestPrice?: string;
  paidAt: string | null;
  reportedPaidAt: string | null;
  releasedAt: string | null;
  dropOffAt: string | null;
  collectionAt: string | null;
  flightDate: string | null;
  releaseFrom: Date | null;
  amount: string;
  payDeadline: string;
  otherName: string;
  city: string;
  openDispute: boolean;
  reviewed: boolean;
  recipientNamed: boolean;
  /** Phase 1: a Zareguzo hub in the destination city handles collection. */
  hubCollection?: boolean;
  cancelPending?: boolean;
};

type Next = { text: string; who: "you" | "them" | "team" | "done"; href?: string; action?: string };

/**
 * Booking progress (booked → paid → handed over → flying → collected →
 * released) with the date of each step, and a "what happens next" box that
 * says whose turn it is and links to the part of the page to act on.
 */
export function Timeline(p: TimelineProps) {
  const { t, locale } = p;
  const d = (iso: string | null) => (iso ? formatDate(iso, locale, false) : null);

  if (p.status === "cancelled" || p.status === "refunded") {
    return (
      <p className="flex items-start gap-3 font-semibold" data-testid="timeline-closed">
        <XCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" />
        {t(p.status === "refunded" ? "match.next.refunded" : "match.next.cancelled")}
      </p>
    );
  }

  const reached = Math.max(0, ORDER.indexOf(p.status));
  const released = p.paymentStatus === "released";
  const done = [
    !p.requested,
    p.paymentStatus === "held_in_escrow" || released || reached >= 1,
    Boolean(p.dropOffAt) || reached >= 2,
    reached >= 3 || Boolean(p.collectionAt),
    Boolean(p.collectionAt),
    released,
  ];
  const current = done.findIndex((x) => !x);
  const dates: (string | null)[] = [
    d(p.createdAt),
    d(p.paidAt),
    d(p.dropOffAt),
    p.flightDate ? t("match.next.flight", { date: d(p.flightDate)! }) : null,
    d(p.collectionAt),
    released ? d(p.releasedAt) : p.openDispute && done[4] ? t("match.next.onHold") : p.releaseFrom ? t("match.next.releaseOn", { date: d(p.releaseFrom.toISOString())! }) : null,
  ];

  const next = nextStep(p, current);
  // One line on where the booking stands, whoever is looking.
  const stage: string = p.requested
    ? t("match.stage.requested")
    : current === 1
      ? t("timeline.acceptedAwaitingPayment")
      : current === 2
        ? t("match.stage.paid")
        : current === 3
          ? t("match.stage.handedOver")
          : current === 4
            ? t("match.stage.flying", { city: p.city })
            : current === 5
              ? t(p.hubCollection ? "match.stage.collected" : "match.stage.collectedDirect", { city: p.city })
              : t("match.stage.released");

  return (
    <div className="space-y-5">
      <ol className="grid gap-3 sm:grid-cols-6 sm:gap-2" data-testid="timeline">
        {STEPS.map((s, i) => {
          const isDone = done[i];
          const isCurrent = i === current;
          const hold = i === 5 && p.openDispute && !released;
          return (
            <li
              key={s}
              aria-current={isCurrent ? "step" : undefined}
              className="relative flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1.5 sm:text-center"
            >
              {/* connector between steps (desktop: horizontal; phone: vertical) */}
              {i > 0 && (
                <span aria-hidden className={`absolute left-[17px] -top-3 h-3 w-0.5 sm:left-auto sm:right-1/2 sm:top-[17px] sm:mr-[22px] sm:h-0.5 sm:w-[calc(100%-36px)] ${done[i] ? "bg-success" : "bg-line"}`} />
              )}
              <span
                className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                  hold ? "border-warning bg-warning-bg text-warning" : isDone ? "border-success bg-success text-white" : isCurrent ? "border-brand-500 bg-white text-brand-600" : "border-line bg-white text-ink-muted"
                }`}
              >
                {hold ? <CircleAlert aria-hidden className="h-5 w-5" /> : isDone ? <Check aria-hidden className="h-5 w-5" /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-semibold sm:text-xs ${isDone || isCurrent ? "text-ink" : "text-ink-muted"}`}>
                  {i === 0 && p.requested ? t("match.steps.requested") : t(`match.steps.${s}`)}
                </span>
                {dates[i] && <span className="block text-xs text-ink-muted">{dates[i]}</span>}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="text-sm" data-testid="timeline-stage">
        <span className="font-semibold text-ink-muted">{t("match.stage.label")}: </span>
        <span className="font-medium">{stage}</span>
      </p>

      {next && (
        <div className={`rounded-lg border p-4 ${next.who === "you" ? "border-brand-500 bg-brand-50" : "border-line bg-white"}`} data-testid="timeline-next">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
            {t("match.next.title")}
            {next.who !== "done" && (
              <>
                {" · "}
                <span className={next.who === "you" ? "text-brand-700" : ""}>
                  {next.who === "you" ? t("match.next.you") : next.who === "team" ? t("match.next.team") : t("match.next.them", { name: p.otherName })}
                </span>
              </>
            )}
          </p>
          <p className="mt-1 font-medium">{next.text}</p>
          {next.href && next.action && (
            <Link href={next.href} className="mt-3 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-600 hover:underline">
              {next.action} <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function nextStep(p: TimelineProps, current: number): Next | null {
  const { t } = p;
  const name = p.otherName;
  const date = p.flightDate ? formatDate(p.flightDate, p.locale) : "";
  const release = p.releaseFrom ? formatDate(p.releaseFrom.toISOString(), p.locale) : "";
  const S = p.role === "sender";
  const T = p.role === "traveller";

  if (p.role === "admin") {
    if (current === -1) return { who: "done", text: t("match.next.done") };
    return { who: "team", text: t("match.next.admin", { step: t(`match.steps.${STEPS[current]}` as MessageKey) }) };
  }
  if (p.openDispute) return { who: "team", text: t("match.next.dispute"), href: "#dispute", action: t("match.next.actions.disputeView") };
  if (p.cancelPending) return { who: "team", text: t("cancel.nextPending"), href: "#cancel", action: t("cancel.view") };

  switch (current) {
    case 0:
      if (T)
        return {
          who: "you",
          text: t("match.next.requestTraveller", { name, kg: p.requestKg ?? "", price: p.requestPrice ?? "", deadline: p.requestDeadline ?? "" }),
          href: "#review",
          action: t("match.next.actions.answer"),
        };
      return { who: "them", text: t("match.next.requestSender", { name, deadline: p.requestDeadline ?? "" }), href: "#chat", action: t("match.next.actions.chat", { name }) };
    case 1:
      if (S && p.reportedPaidAt) return { who: "team", text: t("match.next.payReported") };
      if (S) return { who: "you", text: t("match.next.paySender", { amount: p.amount, deadline: p.payDeadline }), href: "#payment", action: t("match.next.actions.pay") };
      return { who: "them", text: t("match.next.payTraveller", { name, deadline: p.payDeadline }), href: "#chat", action: t("match.next.actions.chat", { name }) };
    case 2:
      if (S) return { who: "you", text: t("match.next.dropSender", { name, date }), href: "#contact", action: t("match.next.actions.contact") };
      return { who: "you", text: t("match.next.dropTraveller", { name, date }), href: "#handover", action: t("match.next.actions.handover") };
    case 3:
      if (S) return { who: "them", text: t("match.next.flySender", { name, date, city: p.city }), href: "#chat", action: t("match.next.actions.chat", { name }) };
      return { who: "you", text: t("match.next.flyTraveller", { name, date }), href: "#handover", action: t("match.next.actions.handover") };
    case 4:
      if (S && !p.recipientNamed) return { who: "you", text: t("match.next.collectSenderNoRecipient", { city: p.city }), href: "#recipient", action: t("match.next.actions.recipient") };
      if (S && p.hubCollection) return { who: "them", text: t("match.next.collectSenderHub", { city: p.city }), href: "#codes", action: t("match.next.actions.codes") };
      if (S) return { who: "them", text: t("match.next.collectSender", { city: p.city }), href: "#codes", action: t("match.next.actions.codes") };
      if (p.hubCollection) return { who: "you", text: t("match.next.collectTravellerHub", { city: p.city }), href: "#handover", action: t("match.next.actions.handover") };
      return { who: "you", text: t("match.next.collectTraveller", { city: p.city }), href: "#handover", action: t("match.next.actions.handover") };
    case 5:
      if (S) return { who: "you", text: t("match.next.releaseSender", { date: release }), href: "#dispute", action: t("match.next.actions.dispute") };
      if (T) return { who: "team", text: t("match.next.releaseTraveller", { date: release }) };
      return null;
    default:
      if (!p.reviewed) return { who: "you", text: t("match.next.doneReview", { name }), href: "#review", action: t("match.next.actions.review") };
      return { who: "done", text: t("match.next.done") };
  }
}
