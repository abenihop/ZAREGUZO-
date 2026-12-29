"use client";

import { BusyText } from "@/components/ui/BusyText";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { requestBooking } from "@/lib/marketplace/actions";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { errorMessage } from "@/components/post/shared";
import { formatMoney, formatKg } from "@/lib/format";
import type { CurrencyCode } from "@/types/database";

type OpenItem = { id: string; description: string; weight_kg: number };

export function BookingForm({
  tripId,
  items,
  remainingKg,
  pricePerKg,
  currency,
  preselect,
}: {
  tripId: string;
  items: OpenItem[];
  remainingKg: number;
  pricePerKg: number;
  currency: CurrencyCode;
  preselect?: string;
}) {
  const { t, locale } = useLanguage();
  const fits = (i: OpenItem) => Number(i.weight_kg) <= Number(remainingKg);
  const first = items.find((i) => i.id === preselect && fits(i)) ?? items.find(fits);
  const [itemId, setItemId] = useState(first?.id);
  const [error, setError] = useState<string>();
  const [matchId, setMatchId] = useState<string>();
  const [pending, startTransition] = useTransition();
  const postHref = `/post/item?trip=${tripId}`;

  if (matchId) {
    return (
      <div className="space-y-4">
        <FormAlert tone="success">{t("journeys.detail.requestSent")}</FormAlert>
        <Link href={`/dashboard/matches/${matchId}#payment`} className="btn-primary w-full">
          {t("dashboard.payNow")}
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-ink-muted">{t("journeys.detail.noItems")}</p>
        <Link href={postHref} className="btn-primary w-full">
          {t("journeys.detail.postItem")}
        </Link>
      </div>
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!itemId) return;
    setError(undefined);
    startTransition(async () => {
      const r = await requestBooking({ tripId, itemId });
      if (r.ok) setMatchId(r.id);
      else setError(errorMessage(t, r.error));
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <fieldset>
        <legend className="field-label">{t("journeys.detail.chooseItem")}</legend>
        <ul className="space-y-2">
          {items.map((i) => {
            const ok = fits(i);
            return (
              <li key={i.id}>
                <label
                  className={`flex min-h-11 items-start gap-3 rounded-lg border p-3 ${
                    !ok ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                  } ${itemId === i.id ? "border-brand-500 bg-brand-50" : "border-line bg-white"}`}
                >
                  <input
                    type="radio"
                    name="item"
                    value={i.id}
                    disabled={!ok}
                    checked={itemId === i.id}
                    onChange={() => setItemId(i.id)}
                    className="mt-1 h-5 w-5 shrink-0 accent-brand-600"
                  />
                  <span className="min-w-0">
                    <span className="line-clamp-2 font-semibold">{i.description}</span>
                    <span className="block text-sm text-ink-muted">
                      {formatKg(i.weight_kg)} kg ·{" "}
                      {ok
                        ? formatMoney(Math.round(Number(i.weight_kg) * Number(pricePerKg) * 100) / 100, currency, locale)
                        : t("journeys.detail.tooHeavy")}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <button type="submit" disabled={pending || !itemId} className="btn-primary w-full text-base">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("journeys.detail.request")}</BusyText>
      </button>
      <Link href={postHref} className="btn-secondary w-full">
        {t("journeys.detail.postItem")}
      </Link>
    </form>
  );
}
