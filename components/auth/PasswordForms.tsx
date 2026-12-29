"use client";

import { BusyText } from "@/components/ui/BusyText";
import { toast } from "@/lib/toast";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { requestPasswordReset, updatePassword } from "@/lib/auth/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "./AuthShell";

export function ForgotPasswordForm() {
  const t = useT();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    startTransition(async () => {
      const r = await requestPasswordReset({ email });
      if (r.ok) {
        setSent(true);
        toast("toast.passwordResetSent");
      } else setError(r.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {sent ? (
        <FormAlert tone="success">{t("auth.forgot.sent")}</FormAlert>
      ) : (
        <>
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <div>
            <label htmlFor="email" className="field-label">
              {t("auth.login.email")}
            </label>
            <input id="email" name="email" type="email" autoComplete="email" required className="field-input" />
          </div>
          <button type="submit" disabled={pending} className="btn-primary w-full text-base">
            <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("auth.forgot.submit")}</BusyText>
          </button>
        </>
      )}
      <p className="text-center">
        <Link href="/login" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
          {t("auth.forgot.back")}
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    startTransition(async () => {
      const r = await updatePassword({ password });
      if (r.ok) router.replace("/dashboard");
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div>
        <label htmlFor="password" className="field-label">
          {t("auth.reset.password")}
        </label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} className="field-input" />
        <span className="field-hint">{t("auth.signup.passwordHint")}</span>
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full text-base">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("auth.reset.submit")}</BusyText>
      </button>
    </form>
  );
}
