"use client";

import { BusyText } from "@/components/ui/BusyText";
import { toast, toastError } from "@/lib/toast";
import { useState, useTransition } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { saveEmailSettings, type EmailSettings } from "@/lib/email/settings-actions";
import type { MessageKey } from "@/lib/i18n/translate";

const OPTIONAL = [
  ["email_route_alerts", "route_alerts"],
  ["email_chat_reminders", "chat_reminders"],
  ["email_news", "news"],
] as const;

export function EmailSettingsForm({ initial, isAdmin = false }: { initial: EmailSettings; isAdmin?: boolean }) {
  const t = useT();
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState<"saved" | "error">();
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const r = await saveEmailSettings(s);
      setMsg(r.ok ? "saved" : "error");
      if (r.ok) toast("toast.saved");
      else toastError();
    });

  return (
    <div className="space-y-3">
      {isAdmin && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-card border border-line bg-white p-4">
          <input
            type="checkbox"
            checked={s.email_admin_summary ?? true}
            onChange={(e) => {
              setS({ ...s, email_admin_summary: e.target.checked });
              setMsg(undefined);
            }}
            className="mt-1 h-5 w-5 shrink-0 accent-brand-600"
          />
          <span>
            <span className="block font-semibold">Admin daily summary</span>
            <span className="block text-sm text-ink-muted">Each morning: the last 24 hours&apos; activity and what&apos;s waiting for the team (ID checks, payments to check, disputes, enquiries).</span>
          </span>
        </label>
      )}
      {OPTIONAL.map(([key, kind]) => (
        <label key={key} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-card border border-line bg-white p-4">
          <input
            type="checkbox"
            checked={s[key]}
            onChange={(e) => {
              setS({ ...s, [key]: e.target.checked });
              setMsg(undefined);
            }}
            className="mt-1 h-5 w-5 shrink-0 accent-brand-600"
          />
          <span>
            <span className="block font-semibold">{t(`emailSettings.kinds.${kind}.title` as MessageKey)}</span>
            <span className="block text-sm text-ink-muted">{t(`emailSettings.kinds.${kind}.body` as MessageKey)}</span>
          </span>
        </label>
      ))}
      <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center">
        <button type="button" onClick={save} disabled={pending} className="btn-primary w-full sm:w-auto">
          <BusyText busy={pending} busyText={t("emailSettings.saving")}>{t("emailSettings.save")}</BusyText>
        </button>
        {msg && (
          <p role="status" className={`font-medium ${msg === "saved" ? "text-success" : "text-danger"}`}>
            {msg === "saved" ? t("emailSettings.saved") : t("emailSettings.error")}
          </p>
        )}
      </div>
    </div>
  );
}
