"use client";

import { useState } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { BusyText } from "@/components/ui/BusyText";
import { FormAlert } from "@/components/auth/AuthShell";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { respondToRequest } from "@/lib/marketplace/match-actions";
import { formatKg, formatMoney } from "@/lib/format";
import type { CurrencyCode } from "@/types/database";
import { useAction } from "./useAction";

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Traveller answers a booking request: accept as asked, accept with a
 * different weight or price, or decline with an optional note.
 */
export function RequestReview({
  matchId,
  askedKg,
  askedPrice,
  remainingKg,
  pricePerKg,
  currency,
}: {
  matchId: string;
  askedKg: number;
  askedPrice: number;
  remainingKg: number;
  pricePerKg: number;
  currency: CurrencyCode;
}) {
  const { t, locale } = useLanguage();
  const { run, error, pending } = useAction();
  const [mode, setMode] = useState<"choose" | "adjust" | "decline">("choose");
  const [kg, setKg] = useState(String(askedKg));
  const [price, setPrice] = useState(String(askedPrice));
  const [priceEdited, setPriceEdited] = useState(false);
  const [reason, setReason] = useState("");
  const money = (n: number) => formatMoney(n, currency, locale);
  const kgNum = Number(kg);
  const priceNum = Number(price);
  const validAdjust = kgNum >= 0.1 && kgNum <= 100 && priceNum > 0;
  const over = (n: number) => n > remainingKg;

  const spaceNote = (n: number) => (
    <p
      className={`rounded-lg border p-3 text-sm font-medium ${over(n) ? "border-warning/30 bg-warning-bg" : "border-line bg-surface text-ink-muted"}`}
      data-testid="review-space"
    >
      {over(n) ? t("match.request.overSpace", { remaining: formatKg(remainingKg) }) : t("match.request.spaceLeft", { remaining: formatKg(remainingKg) })}
    </p>
  );

  if (mode === "adjust") {
    return (
      <form
        className="space-y-4"
        data-testid="review-adjust"
        onSubmit={(e) => {
          e.preventDefault();
          if (!validAdjust) return;
          run(() => respondToRequest(matchId, { accept: true, weightKg: round2(kgNum), price: round2(priceNum) }), undefined, "toast.requestAccepted");
        }}
      >
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="review-kg" className="field-label">{t("match.request.weight")}</label>
            <input
              id="review-kg"
              type="number"
              inputMode="decimal"
              min={0.1}
              max={100}
              step={0.1}
              required
              value={kg}
              onChange={(e) => {
                setKg(e.target.value);
                if (!priceEdited) setPrice(String(round2(Number(e.target.value) * pricePerKg)));
              }}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="review-price" className="field-label">{t("match.request.price", { currency })}</label>
            <input
              id="review-price"
              type="number"
              inputMode="decimal"
              min={0.01}
              step={0.01}
              required
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setPriceEdited(true);
              }}
              className="field-input"
            />
          </div>
        </div>
        <p className="text-sm text-ink-muted">
          {t("match.request.priceHint", { rate: money(pricePerKg), price: money(round2((kgNum || 0) * pricePerKg)) })}
        </p>
        {kgNum > 0 && spaceNote(kgNum)}
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="submit" disabled={pending || !validAdjust} className="btn-primary sm:flex-1" data-testid="review-confirm-adjusted">
            <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>
              {validAdjust ? t("match.request.confirmAdjusted", { kg: formatKg(round2(kgNum)), price: money(round2(priceNum)) }) : t("match.request.acceptAdjusted")}
            </BusyText>
          </button>
          <button type="button" disabled={pending} onClick={() => setMode("choose")} className="btn-ghost justify-center">
            {t("match.request.back")}
          </button>
        </div>
      </form>
    );
  }

  if (mode === "decline") {
    return (
      <form
        className="space-y-4"
        data-testid="review-decline"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => respondToRequest(matchId, { accept: false, reason: reason.trim() || undefined }), undefined, "toast.requestDeclined");
        }}
      >
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <div>
          <label htmlFor="review-reason" className="field-label">{t("match.request.reasonLabel")}</label>
          <textarea
            id="review-reason"
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("match.request.reasonPlaceholder")}
            className="field-input min-h-24 py-3"
          />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="submit" disabled={pending} className="btn-danger-solid sm:flex-1" data-testid="review-confirm-decline">
            <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("match.request.confirmDecline")}</BusyText>
          </button>
          <button type="button" disabled={pending} onClick={() => setMode("choose")} className="btn-ghost justify-center">
            {t("match.request.back")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-4" data-testid="review-choose">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div className="rounded-lg border border-line bg-surface p-4">
        <p className="text-sm text-ink-muted">{t("match.request.asked")}</p>
        <p className="text-xl font-extrabold">{t("match.request.askedValue", { kg: formatKg(askedKg), price: money(askedPrice) })}</p>
      </div>
      {spaceNote(askedKg)}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => respondToRequest(matchId, { accept: true }), undefined, "toast.requestAccepted")}
          className="btn-primary w-full gap-2"
          data-testid="review-accept"
        >
          <Check aria-hidden className="h-5 w-5" />
          <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("match.request.acceptAsRequested")}</BusyText>
        </button>
        <button type="button" disabled={pending} onClick={() => setMode("adjust")} className="btn-secondary w-full gap-2" data-testid="review-adjust-open">
          <SlidersHorizontal aria-hidden className="h-5 w-5" /> {t("match.request.acceptAdjusted")}
        </button>
        <button type="button" disabled={pending} onClick={() => setMode("decline")} className="btn-danger w-full gap-2" data-testid="review-decline-open">
          <X aria-hidden className="h-5 w-5" /> {t("match.request.decline")}
        </button>
      </div>
    </div>
  );
}
