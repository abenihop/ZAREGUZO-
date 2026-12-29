"use client";

import { toast, toastError } from "@/lib/toast";
import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { closeTicket, replyTicket } from "@/lib/support/actions";
import type { MessageKey } from "@/lib/i18n/translate";

/** The member's reply box, with "Close this request" while it's open. */
export function ReplyForm({ ticketId, canClose }: { ticketId: string; canClose: boolean }) {
  const t = useT();
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [closing, startClose] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await replyTicket({ ticketId, message });
      if (!r.ok) {
        toastError();
        return setError(t(`support.errors.${r.error}` as MessageKey));
      }
      setMessage("");
      toast("toast.messageSent");
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor="reply" className="field-label">{t("support.replyLabel")}</label>
        <textarea id="reply" required minLength={2} maxLength={4000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t("support.replyPlaceholder")} className="field-input py-3" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto sm:px-8">
            <BusyText busy={pending} busyText={t("support.sending")}>{t("support.replySend")}</BusyText>
          </button>
          {canClose && (
            <button
              type="button"
              disabled={closing}
              onClick={() => startClose(async () => { await closeTicket(ticketId); router.refresh(); })}
              className="btn-secondary w-full sm:w-auto"
            >
              {closing ? t("support.closing") : t("support.close")}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
