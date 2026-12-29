"use client";

import { toast, toastError } from "@/lib/toast";
import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { requestCancellation, withdrawCancellation } from "@/lib/cancellations/actions";
import { CANCEL_REASONS, TRAVELLER_CANCEL_REASONS, needsDetails } from "@/lib/cancellations/reasons";
import type { MessageKey } from "@/lib/i18n/translate";

const ERR = new Set(["not_cancellable", "already_requested", "too_many", "details_required", "generic"]);

function useRun() {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  function run(action: () => Promise<{ ok: boolean; error?: string }>, onOk?: () => void, success: MessageKey = "toast.saved") {
    setError(undefined);
    start(async () => {
      const r = await action();
      if (r.ok) {
        onOk?.();
        toast(success);
        router.refresh();
      } else {
        const code = ERR.has(r.error ?? "") ? r.error! : "generic";
        if (code === "generic") toastError();
        setError(t(`cancel.errors.${code}` as MessageKey));
      }
    });
  }
  return { run, error, pending };
}

/** "Ask to cancel" form on a paid booking that hasn't been handed over. */
export function CancelRequestForm({ matchId, other, traveller = false }: { matchId: string; other: string; traveller?: boolean }) {
  const t = useT();
  const { run, error, pending } = useRun();
  const [open, setOpen] = useState(false);
  const reasons: readonly (typeof TRAVELLER_CANCEL_REASONS)[number][] = traveller ? TRAVELLER_CANCEL_REASONS : CANCEL_REASONS;
  const [reason, setReason] = useState<(typeof TRAVELLER_CANCEL_REASONS)[number]>("plans_changed");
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
  const needDetails = needsDetails(reason) && details.trim().length < 5;
  return (
    <form
      className="space-y-3"
      data-testid="cancel-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (needDetails) return;
        if (!window.confirm(t("cancel.confirm"))) return;
        run(() => requestCancellation({ matchId, reason, details }), () => setSent(true), "toast.requestSent");
      }}
    >
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div>
        <label htmlFor="cancel-reason" className="field-label">
          {t("cancel.reasonLabel")}
        </label>
        <select id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className="field-input">
          {reasons.map((r) => (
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
        {needDetails && details.length > 0 && <span className="field-hint text-danger">{t("cancel.detailsRequired")}</span>}
      </div>
      <p className="text-sm text-ink-muted">{t("cancel.refundHint")}</p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || needDetails} className="btn-primary min-h-11 disabled:opacity-60">
          <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("cancel.submit")}</BusyText>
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
