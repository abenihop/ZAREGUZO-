"use client";

import { ServerText } from "@/components/i18n/ServerText";
import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { deleteMyAccount } from "@/lib/account/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/translate";

export function DeleteAccount({ email, blocked }: { email: string; blocked: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  if (blocked) return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-danger w-full sm:w-auto">
        {t("account.delete.start")}
      </button>
    );
  }
  const go = () =>
    start(async () => {
      setError(undefined);
      const r = await deleteMyAccount(value);
      if (r.ok) window.location.replace("/account-deleted"); // full reload: the session is gone
      else setError(t(`account.delete.errors.${r.error}` as MessageKey));
    });
  return (
    <div className="space-y-3 rounded-lg border border-danger/40 bg-danger-bg p-4">
      <p className="font-semibold text-danger">{t("account.delete.warning")}</p>
      <label htmlFor="confirm-email" className="field-label">{t("account.delete.typeEmail", { email })}</label>
      <input id="confirm-email" type="email" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} className="field-input bg-white" />
      {error && <p role="alert" className="text-sm font-medium text-danger"><ServerText text={error} /></p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" disabled={pending || value.trim().toLowerCase() !== email.toLowerCase()} onClick={go} className="btn-danger-solid w-full sm:w-auto">
          <BusyText busy={pending} busyText={t("account.delete.deleting")}>{t("account.delete.confirm")}</BusyText>
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary w-full sm:w-auto">{t("account.delete.cancel")}</button>
      </div>
    </div>
  );
}
