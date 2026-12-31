"use client";

import { BusyText } from "@/components/ui/BusyText";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { resendConfirmation, signIn } from "@/lib/auth/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/translate";
import { FormAlert } from "./AuthShell";
import { SocialButtons } from "./SocialButtons";

const ERRORS: Record<string, MessageKey> = {
  invalid_credentials: "auth.errors.invalidCredentials",
  email_not_verified: "auth.errors.emailNotVerified",
  account_suspended: "auth.errors.accountSuspended",
  account_banned: "auth.errors.accountBanned",
  link_invalid: "auth.errors.linkInvalid",
  link_expired: "auth.errors.linkExpired",
  oauth_failed: "auth.social.failed",
};

export function LoginForm({ next, initialError, notice }: { next?: string; initialError?: string; notice?: MessageKey }) {
  const t = useT();
  const [error, setError] = useState(initialError);
  const [email, setEmail] = useState("");
  const [resent, setResent] = useState(false);
  const [pending, startTransition] = useTransition();

  function onResend() {
    startTransition(async () => {
      await resendConfirmation({ email, next });
      setResent(true);
    });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(undefined);
    setResent(false);
    startTransition(async () => {
      // On success the action redirects, so only failures come back.
      const result = await signIn({ email: String(form.get("email")), password: String(form.get("password")), next });
      if (result && !result.ok) setError(result.error);
    });
  }

  const signupHref = `/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
      {notice && !error && <FormAlert tone="success">{t(notice)}</FormAlert>}
      {error && <FormAlert tone="error">{t(ERRORS[error] ?? "auth.errors.generic")}</FormAlert>}
      <SocialButtons next={next} />
      {error === "email_not_verified" &&
        (resent ? (
          <FormAlert tone="success">{t("auth.login.resent")}</FormAlert>
        ) : (
          <button type="button" onClick={onResend} disabled={pending || !email} className="btn-secondary w-full">
            {t("auth.login.resend")}
          </button>
        ))}
      <div>
        <label htmlFor="email" className="field-label">
          {t("auth.login.email")}
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field-input" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <div className="flex items-end justify-between gap-2">
          <label htmlFor="password" className="field-label">
            {t("auth.login.password")}
          </label>
          <Link href="/forgot-password" className="mb-0.5 inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
            {t("auth.login.forgot")}
          </Link>
        </div>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field-input" />
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full text-base">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("auth.login.submit")}</BusyText>
      </button>
      <p className="text-center text-sm text-ink-muted">
        {t("auth.login.noAccount")}{" "}
        <Link href={signupHref} className="btn-ghost">
          {t("auth.login.signupLink")}
        </Link>
      </p>
    </form>
  );
}
