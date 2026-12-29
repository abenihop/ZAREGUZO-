"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CheckCircle2, MapPinPlus } from "lucide-react";
import { BusyText } from "@/components/ui/BusyText";
import { IconBox } from "@/components/ui/IconBox";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { submitCityRequest, type CityRequestResult } from "@/lib/city-requests/actions";

type Direction = "to" | "from";

/** "Request my city": a visitor asks for a route we don't run yet. */
export function CityRequestForm({
  defaultCity = "",
  defaultDirection = "to",
  defaultEmail = "",
  compact = false,
  className = "",
}: {
  defaultCity?: string;
  defaultDirection?: Direction;
  defaultEmail?: string;
  compact?: boolean;
  className?: string;
}) {
  const { t, locale } = useLanguage();
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [direction, setDirection] = useState<Direction>(defaultDirection);
  const [result, setResult] = useState<CityRequestResult | null>(null);
  const [email, setEmail] = useState(defaultEmail);
  const [pending, start] = useTransition();
  const id = compact ? "creq-c" : "creq";

  const submit = (fd: FormData) =>
    start(async () => {
      const input: Record<string, string> = { startedAt: String(startedAt), locale, direction };
      fd.forEach((v, k) => (input[k] = String(v)));
      setEmail(input.email ?? "");
      setResult(await submitCityRequest(input));
    });

  if (result && (result.ok || result.error === "exists")) {
    return (
      <div role="status" data-testid="city-request-done" className={`rounded-card border p-5 text-left sm:p-6 ${result.ok ? "border-success/30 bg-success-bg" : "border-brand-500/30 bg-tint-blue"} ${className}`}>
        {result.ok ? (
          <>
            <p className="flex items-center gap-2 text-lg font-extrabold text-success">
              <CheckCircle2 aria-hidden className="h-6 w-6 shrink-0" strokeWidth={2} />
              {result.already ? t("cityRequest.already", { route: result.route }) : t("cityRequest.sentTitle", { route: result.route })}
            </p>
            {!result.already && <p className="mt-2">{t("cityRequest.sentBody", { email })}</p>}
          </>
        ) : (
          <p className="text-lg font-extrabold">
            {t("cityRequest.exists", { route: result.route })}{" "}
            <Link href={result.href} className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">{t("cityRequest.existsLink")}</Link>
          </p>
        )}
        <button
          type="button"
          onClick={() => { setResult(null); setStartedAt(Date.now()); }}
          className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline"
        >
          {t("cityRequest.another")}
        </button>
      </div>
    );
  }

  const err = result && !result.ok ? result.error : null;
  const bad = (f: string) => !!result && !result.ok && result.error === "invalid" && (result.fields ?? []).includes(f);

  return (
    <form action={submit} data-testid="city-request-form" className={`card bg-white p-5 text-left sm:p-6 ${className}`}>
      <div className="flex items-start gap-3">
        <IconBox icon={MapPinPlus} />
        <div className="min-w-0">
          <h2 className={`font-extrabold ${compact ? "text-lg" : "text-xl"}`}>{t("cityRequest.title")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("cityRequest.body")}</p>
        </div>
      </div>

      <fieldset className="mt-5">
        <legend className="field-label">{t("cityRequest.direction")}</legend>
        <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1">
          {(["to", "from"] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={direction === d}
              data-testid={`creq-dir-${d}`}
              onClick={() => setDirection(d)}
              className={`min-h-11 rounded-full px-3 text-sm font-semibold transition-colors ${direction === d ? "bg-white text-brand-600 shadow-sm ring-1 ring-line" : "text-ink-muted hover:text-ink"}`}
            >
              {t(d === "to" ? "cityRequest.toAddis" : "cityRequest.fromAddis")}
            </button>
          ))}
        </div>
      </fieldset>

      <div className={`mt-4 grid gap-4 ${compact ? "" : "sm:grid-cols-2"}`}>
        <div>
          <label htmlFor={`${id}-city`} className="field-label">{t(direction === "to" ? "cityRequest.cityTo" : "cityRequest.cityFrom")}</label>
          <input
            id={`${id}-city`}
            name="city"
            required
            minLength={2}
            maxLength={80}
            defaultValue={defaultCity}
            placeholder={t("cityRequest.cityPlaceholder")}
            autoComplete="address-level2"
            aria-invalid={bad("city") || undefined}
            className={`field-input ${bad("city") ? "border-danger" : ""}`}
          />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="field-label">{t("cityRequest.email")}</label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            required
            maxLength={200}
            defaultValue={defaultEmail}
            autoComplete="email"
            aria-invalid={bad("email") || undefined}
            className={`field-input ${bad("email") ? "border-danger" : ""}`}
          />
        </div>
      </div>
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {err && (
        <p role="alert" className="mt-3 font-medium text-danger">
          {t(err === "too_many" ? "cityRequest.tooMany" : err === "invalid" ? "cityRequest.invalid" : "cityRequest.generic")}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto" data-testid="creq-submit">
          <BusyText busy={pending} busyText={t("cityRequest.sending")}>{t("cityRequest.submit")}</BusyText>
        </button>
        <p className="text-sm text-ink-muted">
          {t("cityRequest.privacy")} <a href="/privacy" className="font-semibold text-brand-600 hover:underline">{t("cityRequest.privacyLink")}</a>
        </p>
      </div>
    </form>
  );
}
