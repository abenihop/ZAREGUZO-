"use client";

import { Gift, MailCheck, Package, Plane } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { signUp } from "@/lib/auth/actions";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "./AuthShell";

type Role = "sender" | "traveler";
// Stored in English; shown in the visitor's language.
const COUNTRIES: [string, string][] = [
  ["United Kingdom", "ዩናይትድ ኪንግደም"],
  ["United States", "አሜሪካ"],
  ["Canada", "ካናዳ"],
  ["Germany", "ጀርመን"],
  ["Italy", "ጣሊያን"],
  ["Sweden", "ስዊድን"],
  ["Poland", "ፖላንድ"],
  ["United Arab Emirates", "የተባበሩት አረብ ኤምሬቶች"],
  ["Saudi Arabia", "ሳዑዲ አረቢያ"],
  ["South Africa", "ደቡብ አፍሪካ"],
  ["China", "ቻይና"],
  ["Thailand", "ታይላንድ"],
  ["Ethiopia", "ኢትዮጵያ"],
  ["Other", "ሌላ"],
];

export function SignupForm({ initialRole, next, referralCode, inviter }: { initialRole: Role; next?: string; referralCode?: string; inviter?: string }) {
  const { t, locale } = useLanguage();
  const [role, setRole] = useState<Role>(initialRole);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
  const [sentTo, setSentTo] = useState<string>();
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(undefined);
    setFieldErrors({});
    startTransition(async () => {
      const email = String(f.get("email"));
      const result = await signUp({
        fullName: String(f.get("fullName")),
        email,
        password: String(f.get("password")),
        phone: String(f.get("phone") ?? ""),
        country: String(f.get("country") ?? ""),
        role,
        preferredLanguage: locale,
        next,
        referralCode,
      });
      if (result.ok) setSentTo(email);
      else {
        setError(result.fieldErrors ? t("auth.errors.checkForm") : result.error);
        setFieldErrors(result.fieldErrors ?? {});
      }
    });
  }

  if (sentTo) {
    return (
      <div className="space-y-3 text-center">
        <IconBox icon={MailCheck} size="xl" tone="blue" className="mx-auto" />
        <h2 className="text-xl font-extrabold">{t("auth.signup.checkEmailTitle")}</h2>
        <p className="text-ink-muted">{t("auth.signup.checkEmailBody", { email: sentTo })}</p>
      </div>
    );
  }

  const fieldError = (name: string) =>
    fieldErrors[name]?.[0] ? (
      <span id={`${name}-error`} className="field-error">
        {fieldErrors[name]![0]}
      </span>
    ) : null;
  const invalid = (name: string) => (fieldErrors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {});

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {inviter && (
        <p className="rounded-lg border border-success/30 bg-success-bg px-4 py-3 text-sm font-semibold text-success">
          <Gift aria-hidden className="mr-1.5 inline h-4 w-4 align-[-2px]" strokeWidth={2} />{t("referral.invitedBy", { name: inviter })}
        </p>
      )}
      {error && <FormAlert tone="error">{error}</FormAlert>}

      <fieldset>
        <legend className="field-label">{t("auth.signup.roleLabel")}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(["sender", "traveler"] as const).map((r) => (
            <label
              key={r}
              className={`flex min-h-11 cursor-pointer flex-col rounded-lg border p-3 transition-colors ${
                role === r ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/30" : "border-line bg-white hover:border-brand-500"
              }`}
            >
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
              <span className="flex items-center gap-2 font-bold">
                {r === "sender" ? <Package aria-hidden className="h-5 w-5 text-brand-500" strokeWidth={1.75} /> : <Plane aria-hidden className="h-5 w-5 text-brand-500" strokeWidth={1.75} />}
                {r === "sender" ? t("auth.signup.roleSender") : t("auth.signup.roleTraveler")}
              </span>
              <span className="text-sm text-ink-muted">{r === "sender" ? t("auth.signup.roleSenderHint") : t("auth.signup.roleTravelerHint")}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="fullName" className="field-label">
          {t("auth.signup.fullName")}
        </label>
        <input id="fullName" name="fullName" autoComplete="name" required minLength={2} maxLength={120} className="field-input" {...invalid("fullName")} />
        {fieldError("fullName")}
      </div>
      <div>
        <label htmlFor="email" className="field-label">
          {t("auth.signup.email")}
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field-input" {...invalid("email")} />
        {fieldError("email")}
      </div>
      <div>
        <label htmlFor="password" className="field-label">
          {t("auth.signup.password")}
        </label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} aria-describedby="password-hint" className="field-input" {...invalid("password")} />
        <span id="password-hint" className="field-hint">
          {t("auth.signup.passwordHint")}
        </span>
        {fieldError("password")}
      </div>
      <div>
        <label htmlFor="phone" className="field-label">
          {t("auth.signup.phone")}
        </label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+44…" className="field-input" {...invalid("phone")} />
        <span className="field-hint">{t("auth.signup.phoneHint")}</span>
        {fieldError("phone")}
      </div>
      <div>
        <label htmlFor="country" className="field-label">
          {t("auth.signup.country")}
        </label>
        <select id="country" name="country" className="field-input" defaultValue="United Kingdom">
          {COUNTRIES.map(([en, am]) => (
            <option key={en} value={en}>
              {locale === "am" ? am : en}
            </option>
          ))}
        </select>
      </div>

      <button type="submit" disabled={pending} className="btn-primary w-full text-base">
        {pending ? t("home.quickPost.submitting") : t("auth.signup.submit")}
      </button>
      <p className="text-xs text-ink-muted">
        {t("auth.signup.terms")}
      </p>
      <p className="text-center text-sm text-ink-muted">
        {t("auth.signup.haveAccount")}{" "}
        <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">
          {t("auth.signup.loginLink")}
        </Link>
      </p>
    </form>
  );
}
