"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { requestCancellation, withdrawCancellation } from "@/lib/cancellations/actions";
import { CANCEL_REASONS } from "@/lib/cancellations/reasons";
import type { MessageKey } from "@/lib/i18n/translate";

const ERR = new Set(["not_cancellable", "already_requested", "too_many", "details_required", "generic"]);

function useRun() {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  function run(action: () => Promise<{ ok: boolean; error?: string }>, onOk?: () => void) {
    setError(undefined);
    start(async () => {
      const r = await action();
      if (r.ok) {
        onOk?.();
        router.refresh();
      } else {
        const code = ERR.has(r.error ?? "") ? r.error! : "generic";
        setError(t(`cancel.errors.${code}` as MessageKey));
      }
    });
  }
  return { run, error, pending };
}

/** "Ask to cancel" form on a paid booking that hasn't been handed over. */
export function CancelRequestForm({ matchId, other }: { matchId: string; other: string }) {
  const t = useT();
  const { run, error, pending } = useRun();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof CANCEL_REASONS)[number]>("plans_changed");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);

  if (sent) return <FormAlert tone="success">{t("cancel.sent", { name: other })}</FormAlert>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary min-h-11" data-testid="cancel-open">
        {t("cancel.submit")}
      </button>
    );
  }
  const needDetails = reason === "other" && details.trim().length < 5;
  return (
    <form
      className="space-y-3"
      data-testid="cancel-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (needDetails) return;
        if (!window.confirm(t("cancel.confirm"))) return;
        run(() => requestCancellation({ matchId, reason, details }), () => setSent(true));
      }}
    >
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div>
        <label htmlFor="cancel-reason" className="field-label">
          {t("cancel.reasonLabel")}
        </label>
        <select id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className="field-input">
          {CANCEL_REASONS.map((r) => (
            <option key={r} value={r}>
              {t(`cancel.reasons.${r}`)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="cancel-details" className="field-label">
          {t("cancel.detailsLabel")}
        </label>
        <textarea id="cancel-details" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3} className="field-input py-3" />
        {reason === "other" && needDetails && details.length > 0 && <span className="field-hint text-danger">{t("cancel.detailsRequired")}</span>}
      </div>
      <p className="text-sm text-ink-muted">{t("cancel.refundHint")}</p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || needDetails} className="btn-primary min-h-11 disabled:opacity-60">
          {pending ? t("home.quickPost.submitting") : t("cancel.submit")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 px-3 font-semibold text-ink-muted hover:text-ink">
          {t("cancel.keep")}
        </button>
      </div>
    </form>
  );
}

export function WithdrawCancellation({ requestId, matchId }: { requestId: string; matchId: string }) {
  const t = useT();
  const { run, error, pending } = useRun();
  return (
    <div className="mt-3">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <button type="button" disabled={pending} onClick={() => run(() => withdrawCancellation(requestId, matchId))} className="btn-secondary min-h-11">
        {t("cancel.withdraw")}
      </button>
    </div>
  );
}
