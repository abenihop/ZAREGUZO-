"use client";

import { toast, toastError } from "@/lib/toast";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/translate";
import { localizeError } from "@/lib/i18n/server-errors";

const KNOWN: Record<string, MessageKey> = {
  invalid_code: "match.errors.invalid_code",
  too_many_attempts: "match.errors.too_many_attempts",
  dispute_reason: "match.errors.dispute_reason",
  already_reviewed: "match.errors.already_reviewed",
  method_unavailable: "match.payment.methodUnavailable",
  invalid: "auth.errors.checkForm",
  wrong_role: "post.errors.notAllowed",
  signed_out: "post.errors.notAllowed",
  generic: "auth.errors.generic",
};

/** Runs a server action, shows its error in the visitor's language, refreshes the page on success. */
export function useAction() {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function run<R extends { ok: boolean; error?: string }>(action: () => Promise<R>, onOk?: (r: R) => void, success?: MessageKey) {
    setError(undefined);
    startTransition(async () => {
      const r = await action();
      if (r.ok) {
        onOk?.(r);
        if (success) toast(success);
        router.refresh();
      } else {
        const code = r.error ?? "generic";
        if (!KNOWN[code] || code === "generic") toastError();
        setError(KNOWN[code] ? t(KNOWN[code]) : localizeError(t, code));
      }
    });
  }
  return { run, error, pending };
}
