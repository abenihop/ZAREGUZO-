import { Check } from "lucide-react";
import type { Translator } from "@/lib/i18n/translate";
import type { MatchStatus, PaymentStatus } from "@/types/database";

const ORDER: MatchStatus[] = ["pending_payment", "paid_escrow", "handed_to_traveler", "in_transit", "delivered"];
const STEPS = ["booked", "paid", "droppedOff", "inTransit", "delivered", "released"] as const;

/** Booking progress: booked → paid → handed over → in transit → collected → released. */
export function Timeline({ t, status, paymentStatus, hasDropOff, hasCollection }: {
  t: Translator;
  status: MatchStatus;
  paymentStatus: PaymentStatus | null;
  hasDropOff: boolean;
  hasCollection: boolean;
}) {
  if (status === "cancelled" || status === "refunded") return null;
  const reached = Math.max(0, ORDER.indexOf(status));
  const done = [
    true,
    paymentStatus === "held_in_escrow" || paymentStatus === "released" || reached >= 1,
    hasDropOff || reached >= 2,
    reached >= 3 || hasCollection,
    hasCollection,
    paymentStatus === "released",
  ];
  const current = done.findIndex((d) => !d);

  return (
    <ol className="grid grid-cols-3 gap-y-4 sm:grid-cols-6">
      {STEPS.map((s, i) => (
        <li key={s} className="flex flex-col items-center text-center" aria-current={i === current ? "step" : undefined}>
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold ${
              done[i] ? "border-success bg-success text-white" : i === current ? "border-brand-500 text-brand-600" : "border-line text-ink-muted"
            }`}
          >
            {done[i] ? <Check aria-hidden className="h-5 w-5" /> : i + 1}
          </span>
          <span className={`mt-1.5 text-xs font-semibold ${done[i] || i === current ? "text-ink" : "text-ink-muted"}`}>{t(`match.steps.${s}`)}</span>
        </li>
      ))}
    </ol>
  );
}
