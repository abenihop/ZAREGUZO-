"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createTrip } from "@/lib/marketplace/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { CITIES } from "@/lib/site";
import { FormAlert } from "@/components/auth/AuthShell";
import { errorMessage, FieldError, invalidProps, type FieldErrors } from "./shared";

const CURRENCIES = ["GBP", "USD", "AED", "ETB"] as const;
type Currency = (typeof CURRENCIES)[number];

/** Sensible default currency for where the traveller departs from. */
function currencyFor(city: string): Currency {
  const c = city.toLowerCase();
  if (c.includes("washington") || c.includes("dc") || c.includes("new york")) return "USD";
  if (c.includes("dubai")) return "AED";
  if (c.includes("addis")) return "ETB";
  return "GBP";
}

type Props = {
  defaults: { from?: string; to?: string; date?: string; kg?: string };
};

export function TripForm({ defaults }: Props) {
  const t = useT();
  const router = useRouter();
  const [currency, setCurrency] = useState<Currency>(currencyFor(defaults.from ?? ""));
  const [currencyTouched, setCurrencyTouched] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();
  const today = new Date().toISOString().slice(0, 10);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(undefined);
    setFieldErrors({});
    startTransition(async () => {
      const r = await createTrip({
        departureCity: String(f.get("departureCity") ?? ""),
        destinationCity: String(f.get("destinationCity") ?? ""),
        flightDate: String(f.get("flightDate") ?? ""),
        airline: String(f.get("airline") ?? ""),
        availableKg: String(f.get("availableKg") ?? ""),
        pricePerKg: String(f.get("pricePerKg") ?? ""),
        currency,
        visaStatusConfirmed: f.get("visa") === "on",
        routeDocumentValidConfirmed: f.get("routeDoc") === "on",
      } as Parameters<typeof createTrip>[0]);
      if (r.ok) router.push(`/dashboard?posted=trip`);
      else {
        setError(errorMessage(t, r.error));
        setFieldErrors(r.fieldErrors ?? {});
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <datalist id="trip-cities">
        {CITIES.map((c) => (
          <option key={c.value} value={c.value} />
        ))}
      </datalist>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="departureCity" className="field-label">
            {t("post.trip.from")}
          </label>
          <input
            id="departureCity"
            name="departureCity"
            list="trip-cities"
            required
            defaultValue={defaults.from}
            placeholder={t("postForm.fromPlaceholder")}
            onChange={(e) => !currencyTouched && setCurrency(currencyFor(e.target.value))}
            className="field-input"
            {...invalidProps(fieldErrors, "departureCity")}
          />
          <FieldError errors={fieldErrors} name="departureCity" />
        </div>
        <div>
          <label htmlFor="destinationCity" className="field-label">
            {t("post.trip.to")}
          </label>
          <input id="destinationCity" name="destinationCity" list="trip-cities" required defaultValue={defaults.to || "Addis Ababa"} className="field-input" {...invalidProps(fieldErrors, "destinationCity")} />
          <FieldError errors={fieldErrors} name="destinationCity" />
        </div>
        <div>
          <label htmlFor="flightDate" className="field-label">
            {t("post.trip.date")}
          </label>
          <input id="flightDate" name="flightDate" type="date" required min={today} defaultValue={defaults.date} className="field-input" {...invalidProps(fieldErrors, "flightDate")} />
          <FieldError errors={fieldErrors} name="flightDate" />
        </div>
        <div>
          <label htmlFor="airline" className="field-label">
            {t("post.trip.airline")}
          </label>
          <input id="airline" name="airline" maxLength={80} autoComplete="off" className="field-input" />
        </div>
        <div>
          <label htmlFor="availableKg" className="field-label">
            {t("post.trip.availableKg")}
          </label>
          <input id="availableKg" name="availableKg" type="number" inputMode="decimal" min="0.5" max="100" step="0.5" required defaultValue={defaults.kg} className="field-input" {...invalidProps(fieldErrors, "availableKg")} />
          <FieldError errors={fieldErrors} name="availableKg" />
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <div>
            <label htmlFor="pricePerKg" className="field-label">
              {t("post.trip.pricePerKg")}
            </label>
            <input id="pricePerKg" name="pricePerKg" type="number" inputMode="decimal" min="0" step="0.5" required className="field-input" {...invalidProps(fieldErrors, "pricePerKg")} />
            <FieldError errors={fieldErrors} name="pricePerKg" />
          </div>
          <div>
            <label htmlFor="currency" className="field-label">
              {t("post.trip.currency")}
            </label>
            <select
              id="currency"
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value as Currency);
                setCurrencyTouched(true);
              }}
              className="field-input"
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <fieldset className="space-y-2 rounded-card border border-line bg-surface p-4">
        <legend className="px-1 font-bold">{t("post.trip.docsTitle")}</legend>
        {/* Two independent confirmations, ticked for every trip (documents can differ per route). */}
        {(
          [
            ["visa", "post.trip.visa", "visaStatusConfirmed"],
            ["routeDoc", "post.trip.routeDoc", "routeDocumentValidConfirmed"],
          ] as const
        ).map(([name, label, field]) => (
          <div key={name}>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
              <input type="checkbox" name={name} required className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
              <span className="text-sm">{t(label)}</span>
            </label>
            <FieldError errors={fieldErrors} name={field} />
          </div>
        ))}
        <p className="text-sm text-ink-muted">{t("post.trip.docsHint")}</p>
      </fieldset>

      <button type="submit" disabled={pending} className="btn-primary w-full text-base sm:w-auto sm:px-10">
        {pending ? t("home.quickPost.submitting") : t("post.trip.submit")}
      </button>
    </form>
  );
}
