"use client";

import { BusyText } from "@/components/ui/BusyText";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { requestBooking } from "@/lib/marketplace/actions";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { errorMessage } from "@/components/post/shared";
import { formatMoney, formatKg } from "@/lib/format";
import { ShieldCheck, TriangleAlert } from "lucide-react";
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
  // Any open item can be requested; asking for more than is left only warns (the traveller decides).
  const fits = (i: OpenItem) => Number(i.weight_kg) <= Number(remainingKg);
  const first = items.find((i) => i.id === preselect) ?? items.find(fits) ?? items[0];
  const [itemId, setItemId] = useState(first?.id);
  const [error, setError] = useState<string>();
  const [matchId, setMatchId] = useState<string>();
  const [pending, startTransition] = useTransition();
  const postHref = `/post/item?trip=${tripId}`;
  const selected = items.find((i) => i.id === itemId);

  if (matchId) {
    return (
      <div className="space-y-4">
        <FormAlert tone="success">{t("journeys.detail.requestSent")}</FormAlert>
        <p className="flex items-start gap-2 text-sm text-ink-muted">
          <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t("journeys.detail.howRequests")}
        </p>
        <Link href={`/dashboard/matches/${matchId}`} className="btn-primary w-full" data-testid="view-request">
          {t("journeys.detail.viewRequest")}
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
                  className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                    itemId === i.id ? "border-brand-500 bg-brand-50" : "border-line bg-white"
                  }`}
                >
                  <input
                    type="radio"
                    name="item"
                    value={i.id}
                    checked={itemId === i.id}
                    onChange={() => setItemId(i.id)}
                    className="mt-1 h-5 w-5 shrink-0 accent-brand-600"
                  />
                  <span className="min-w-0">
                    <span className="line-clamp-2 font-semibold">{i.description}</span>
                    <span className="block text-sm text-ink-muted">
                      {formatKg(i.weight_kg)} kg · {formatMoney(Math.round(Number(i.weight_kg) * Number(pricePerKg) * 100) / 100, currency, locale)}
                    </span>
                    {!ok && <span className="mt-1 inline-block badge-warning">{t("journeys.detail.overSpaceTag")}</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      {selected && !fits(selected) && (
        <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-bg p-3 text-sm font-medium" role="status" data-testid="over-space">
          <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          {t("journeys.detail.overSpace", { remaining: formatKg(remainingKg) })}
        </p>
      )}
      <button type="submit" disabled={pending || !itemId} className="btn-primary w-full text-base">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("journeys.detail.request")}</BusyText>
      </button>
      <p className="flex items-start gap-2 text-sm text-ink-muted">
        <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t("journeys.detail.howRequests")}
      </p>
      <Link href={postHref} className="btn-secondary w-full">
        {t("journeys.detail.postItem")}
      </Link>
    </form>
  );
}
