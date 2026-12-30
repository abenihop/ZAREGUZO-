"use client";

import { BusyText } from "@/components/ui/BusyText";
import { Lightbulb } from "lucide-react";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { createTrip, updateTrip } from "@/lib/marketplace/actions";
import { useLanguage, useT } from "@/components/i18n/LanguageProvider";
import { CITIES, citySuggestion, currencyForCity as currencyFor } from "@/lib/site";
import { CURRENCY_CODES, type CurrencyCode, type TripRow } from "@/types/database";
import { FormAlert } from "@/components/auth/AuthShell";
import { getPriceSuggestion, type PriceSuggestion } from "@/lib/marketplace/price-actions";
import { formatMoney } from "@/lib/format";
import { errorMessage, FieldError, invalidProps, type FieldErrors } from "./shared";
import { PriceEstimate, RecentRouteChips, rememberRoute } from "./SmartPost";

type Currency = CurrencyCode;

type Props = {
  defaults: { from?: string; to?: string; date?: string; kg?: string };
  /** Editing an existing trip. With bookings, only the spare space can change. */
  existing?: Pick<TripRow, "id" | "departure_city" | "destination_city" | "flight_date" | "airline" | "available_kg" | "price_per_kg" | "currency" | "traveller_note">;
  spaceOnly?: boolean;
};

export function TripForm({ defaults, existing, spaceOnly = false }: Props) {
  const t = useT();
  const { locale } = useLanguage();
  const router = useRouter();
  const [from, setFrom] = useState(existing?.departure_city ?? defaults.from ?? "");
  const [to, setTo] = useState(existing?.destination_city ?? (defaults.to || "Addis Ababa"));
  const [price, setPrice] = useState(existing ? String(existing.price_per_kg) : "");
  const [suggestion, setSuggestion] = useState<PriceSuggestion>(null);
  const [currency, setCurrency] = useState<Currency>(existing?.currency ?? currencyFor(defaults.from ?? ""));
  const [currencyTouched, setCurrencyTouched] = useState(Boolean(existing));
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();
  const today = new Date().toISOString().slice(0, 10);

  // Look up what travellers charge on this route (debounced while typing).
  useEffect(() => {
    let live = true;
    const id = setTimeout(() => {
      getPriceSuggestion(from, to, currency).then((s) => live && setSuggestion(s), () => live && setSuggestion(null));
    }, 400);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [from, to, currency]);
  const money = (n: number) => formatMoney(n, currency, locale);
  const entered = Number(price);
  const unusual =
    suggestion && entered > 0 ? (entered > suggestion.high * 2 ? "high" : entered < suggestion.low / 2 ? "low" : null) : null;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(undefined);
    setFieldErrors({});
    startTransition(async () => {
      const payload = {
        departureCity: String(f.get("departureCity") ?? ""),
        destinationCity: String(f.get("destinationCity") ?? ""),
        flightDate: String(f.get("flightDate") ?? ""),
        airline: String(f.get("airline") ?? ""),
        availableKg: String(f.get("availableKg") ?? ""),
        pricePerKg: String(f.get("pricePerKg") ?? ""),
        currency,
        visaStatusConfirmed: f.get("visa") === "on",
        routeDocumentValidConfirmed: f.get("routeDoc") === "on",
        travellerNote: String(f.get("travellerNote") ?? ""),
      } as Parameters<typeof createTrip>[0];
      const r = existing ? await updateTrip(existing.id, payload, spaceOnly) : await createTrip(payload);
      if (r.ok && !existing) rememberRoute(payload.departureCity, payload.destinationCity);
      if (r.ok) router.push(existing ? "/dashboard?updated=trip" : `/dashboard?posted=trip`);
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
          <option key={c.value} value={c.value}>
            {citySuggestion(c, t(c.label))}
          </option>
        ))}
      </datalist>

      {!existing && (
        <RecentRouteChips
          onPick={(r) => {
            const f = document.getElementById("departureCity") as HTMLInputElement | null;
            const d = document.getElementById("destinationCity") as HTMLInputElement | null;
            if (f) f.value = r.from;
            if (d) d.value = r.to;
            setFrom(r.from);
            setTo(r.to);
            if (!currencyTouched) setCurrency(currencyFor(r.from));
          }}
        />
      )}
      <div className="grid gap-4 lg:gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="departureCity" className="field-label">
            {t("post.trip.from")}
          </label>
          <input
            id="departureCity" disabled={spaceOnly}
            name="departureCity"
            list="trip-cities"
            required
            defaultValue={from}
            placeholder={t("postForm.fromPlaceholder")}
            onChange={(e) => {
              setFrom(e.target.value);
              if (!currencyTouched) setCurrency(currencyFor(e.target.value));
            }}
            className="field-input"
            {...invalidProps(fieldErrors, "departureCity")}
          />
          <FieldError errors={fieldErrors} name="departureCity" />
        </div>
        <div>
          <label htmlFor="destinationCity" className="field-label">
            {t("post.trip.to")}
          </label>
          <input id="destinationCity" disabled={spaceOnly} name="destinationCity" list="trip-cities" required defaultValue={to} onChange={(e) => setTo(e.target.value)} className="field-input" {...invalidProps(fieldErrors, "destinationCity")} />
          <FieldError errors={fieldErrors} name="destinationCity" />
        </div>
        <div>
          <label htmlFor="flightDate" className="field-label">
            {t("post.trip.date")}
          </label>
          <input id="flightDate" disabled={spaceOnly} name="flightDate" type="date" required min={today} defaultValue={existing?.flight_date ?? defaults.date} className="field-input" {...invalidProps(fieldErrors, "flightDate")} />
          <FieldError errors={fieldErrors} name="flightDate" />
        </div>
        <div>
          <label htmlFor="airline" className="field-label">
            {t("post.trip.airline")}
          </label>
          <input id="airline" disabled={spaceOnly} defaultValue={existing?.airline ?? ""} name="airline" maxLength={80} autoComplete="off" className="field-input" />
        </div>
        <div>
          <label htmlFor="availableKg" className="field-label">
            {t("post.trip.availableKg")}
          </label>
          <input id="availableKg" name="availableKg" type="number" inputMode="decimal" min="0.5" max="100" step="0.5" required defaultValue={existing ? String(existing.available_kg) : defaults.kg} className="field-input" {...invalidProps(fieldErrors, "availableKg")} />
          <FieldError errors={fieldErrors} name="availableKg" />
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <div>
            <label htmlFor="pricePerKg" className="field-label">
              {t("post.trip.pricePerKg")}
            </label>
            <input
              id="pricePerKg" disabled={spaceOnly}
              name="pricePerKg"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              aria-describedby={suggestion ? "price-hint" : undefined}
              className="field-input"
              {...invalidProps(fieldErrors, "pricePerKg")}
            />
            <FieldError errors={fieldErrors} name="pricePerKg" />
          </div>
          <div>
            <label htmlFor="currency" className="field-label">
              {t("post.trip.currency")}
            </label>
            <select
              id="currency"
              disabled={spaceOnly}
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value as Currency);
                setCurrencyTouched(true);
              }}
              className="field-input"
            >
              {CURRENCY_CODES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {suggestion && (
            <div id="price-hint" aria-live="polite" className="col-span-2 rounded-lg border border-info/30 bg-info-bg px-3 py-2 text-sm text-info">
              <p>
                <Lightbulb aria-hidden className="mr-1 inline h-4 w-4 align-[-2px]" strokeWidth={2} />
                {suggestion.low === suggestion.high
                  ? t(suggestion.scope === "route" ? "post.trip.priceHintOne" : "post.trip.priceHintOneAll", { price: money(suggestion.median) })
                  : t(suggestion.scope === "route" ? "post.trip.priceHint" : "post.trip.priceHintAll", { low: money(suggestion.low), high: money(suggestion.high) })}
              </p>
              {!price && (
                <button type="button" onClick={() => setPrice(String(suggestion.median))} className="mt-1 inline-flex min-h-11 items-center font-semibold underline">
                  {t("post.trip.priceUse", { price: money(suggestion.median) })}
                </button>
              )}
              {unusual && <p className="mt-1 font-semibold text-warning">{t(unusual === "high" ? "post.trip.priceHigh" : "post.trip.priceLow")}</p>}
            </div>
          )}
          {/* No trips on this route yet: fall back to the typical diaspora range. */}
          {!suggestion && !spaceOnly && <PriceEstimate from={from} to={to} className="col-span-2" />}
        </div>
      </div>

      <div>
        <label htmlFor="travellerNote" className="field-label">
          {t("post.trip.note")}
        </label>
        <textarea id="travellerNote" disabled={spaceOnly} defaultValue={existing?.traveller_note ?? ""} name="travellerNote" maxLength={300} rows={2} placeholder={t("post.trip.notePlaceholder")} className="field-input py-3" aria-describedby="travellerNote-hint" {...invalidProps(fieldErrors, "travellerNote")} />
        <span id="travellerNote-hint" className="field-hint">{t("post.noteHint")}</span>
        <FieldError errors={fieldErrors} name="travellerNote" />
      </div>

      {spaceOnly && <FormAlert tone="info">{t("editPost.tripLocked")}</FormAlert>}

      {!existing && (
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
      )}

      <button type="submit" disabled={pending} className="btn-primary w-full text-base sm:w-auto sm:px-10">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t(existing ? "editPost.save" : "post.trip.submit")}</BusyText>
      </button>
    </form>
  );
}
