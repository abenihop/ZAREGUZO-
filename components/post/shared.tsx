"use client";

import { ServerText } from "@/components/i18n/ServerText";
import { localizeError } from "@/lib/i18n/server-errors";
import type { Translator } from "@/lib/i18n/translate";

export type FieldErrors = Record<string, string[] | undefined>;

/** Turns a server action error code into a message in the visitor's language. */
export function errorMessage(t: Translator, code: string) {
  if (code === "invalid") return t("auth.errors.checkForm");
  if (code === "wrong_role" || code === "signed_out") return t("post.errors.notAllowed");
  if (code === "generic") return t("auth.errors.generic");
  return localizeError(t, code); // a readable message from the database rules, translated when we can
}

export function FieldError({ errors, name }: { errors: FieldErrors; name: string }) {
  const msg = errors[name]?.[0];
  return msg ? (
    <span id={`${name}-error`} className="field-error">
      <ServerText text={msg} />
    </span>
  ) : null;
}

export const invalidProps = (errors: FieldErrors, name: string) =>
  errors[name] ? { "aria-invalid": true as const, "aria-describedby": `${name}-error` } : {};

