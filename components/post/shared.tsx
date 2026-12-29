"use client";

import { toast, toastError } from "@/lib/toast";
import { BusyText } from "@/components/ui/BusyText";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { switchRole } from "@/lib/marketplace/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import type { Translator } from "@/lib/i18n/translate";
import { FormAlert } from "@/components/auth/AuthShell";

export type FieldErrors = Record<string, string[] | undefined>;

/** Turns a server action error code into a message in the visitor's language. */
export function errorMessage(t: Translator, code: string) {
  if (code === "invalid") return t("auth.errors.checkForm");
  if (code === "wrong_role" || code === "signed_out") return t("post.errors.notAllowed");
  if (code === "generic") return t("auth.errors.generic");
  return code; // a readable message from the database rules
}

export function FieldError({ errors, name }: { errors: FieldErrors; name: string }) {
  const msg = errors[name]?.[0];
  return msg ? (
    <span id={`${name}-error`} className="field-error">
      {msg}
    </span>
  ) : null;
}

export const invalidProps = (errors: FieldErrors, name: string) =>
  errors[name] ? { "aria-invalid": true as const, "aria-describedby": `${name}-error` } : {};

/** Shown when a sender opens the trip form, or a traveller opens the item form. */
export function RoleSwitchCard({ to }: { to: "sender" | "traveler" }) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const title = to === "traveler" ? t("post.roleSwitch.travelerTitle") : t("post.roleSwitch.senderTitle");
  const body = to === "traveler" ? t("post.roleSwitch.travelerBody") : t("post.roleSwitch.senderBody");

  return (
    <div className="space-y-4 rounded-card border border-warning/30 bg-warning-bg p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="text-ink-muted">{body}</p>
      {error && <FormAlert tone="error">{errorMessage(t, error)}</FormAlert>}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await switchRole(to);
            if (r.ok) {
              toast("toast.saved");
              router.refresh();
            } else {
              setError(r.error ?? "generic");
              toastError();
            }
          })
        }
        className="btn-primary w-full sm:w-auto"
      >
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("post.roleSwitch.button")}</BusyText>
      </button>
    </div>
  );
}
