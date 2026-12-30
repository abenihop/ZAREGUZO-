"use client";

import { ServerText } from "@/components/i18n/ServerText";
import { BusyText } from "@/components/ui/BusyText";
import { toast } from "@/lib/toast";
import { ShareButtons } from "@/components/share/ShareButtons";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/LanguageProvider";
import { saveRecipient } from "@/lib/marketplace/recipient-actions";
import type { MessageKey } from "@/lib/i18n/translate";

type Saved = { id: string; full_name: string; phone: string; email: string | null };
type Recipient = { full_name: string; phone: string; email: string | null; track_token: string; notified_at: string | null };

/** Sender: name who collects the parcel and share their tracking link. */
export function RecipientPanel({ matchId, recipient, trackUrl, editable, paid, saved = [] }: { matchId: string; recipient: Recipient | null; trackUrl: string | null; editable: boolean; paid: boolean; saved?: Saved[] }) {
  const t = useT();
  const router = useRouter();
  const [editing, setEditing] = useState(!recipient && editable);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [fields, setFields] = useState({ name: recipient?.full_name ?? "", phone: recipient?.phone ?? "", email: recipient?.email ?? "" });
  const pick = (s: Saved) => setFields({ name: s.full_name, phone: s.phone, email: s.email ?? "" });

  const submit = (fd: FormData) =>
    start(async () => {
      setError(undefined);
      const r = await saveRecipient({
        matchId,
        name: String(fd.get("name") ?? ""),
        phone: String(fd.get("phone") ?? ""),
        email: String(fd.get("email") ?? ""),
      });
      if (r.ok) {
        setEditing(false);
        toast("toast.saved");
        router.refresh();
      } else setError(t(`recipient.errors.${r.error}` as MessageKey));
    });

  if (editing) {
    return (
      <form action={submit} className="space-y-3">
        <p className="text-ink-muted">{t("recipient.intro")}</p>
        {saved.length > 0 && (
          <div>
            <p className="text-sm font-semibold">{t("recipient.savedTitle")}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {saved.map((s) => {
                const active = fields.name === s.full_name && fields.phone === s.phone;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => pick(s)}
                      aria-pressed={active}
                      className={`min-h-11 rounded-full border px-3 text-left text-sm ${active ? "border-brand-600 bg-brand-50 font-semibold text-brand-700" : "border-line bg-white hover:border-brand-500"}`}
                    >
                      {s.full_name} · <span className="text-ink-muted">{s.phone}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div>
          <label htmlFor="r-name" className="field-label">{t("recipient.name")}</label>
          <input id="r-name" name="name" required minLength={2} maxLength={100} value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} autoComplete="off" className="field-input" />
          <p className="mt-1 text-sm text-ink-muted">{t("recipient.nameHint")}</p>
        </div>
        <div>
          <label htmlFor="r-phone" className="field-label">{t("recipient.phone")}</label>
          <input id="r-phone" name="phone" type="tel" required inputMode="tel" placeholder="+251 9…" value={fields.phone} onChange={(e) => setFields({ ...fields, phone: e.target.value })} autoComplete="off" className="field-input" />
        </div>
        <div>
          <label htmlFor="r-email" className="field-label">{t("recipient.email")}</label>
          <input id="r-email" name="email" type="email" value={fields.email} onChange={(e) => setFields({ ...fields, email: e.target.value })} autoComplete="off" className="field-input" />
          <p className="mt-1 text-sm text-ink-muted">{t("recipient.emailHint")}</p>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-danger"><ServerText text={error} /></p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="submit" disabled={pending} className="btn-secondary w-full sm:w-auto"><BusyText busy={pending} busyText={t("recipient.saving")}>{t("recipient.save")}</BusyText></button>
          {recipient && <button type="button" onClick={() => setEditing(false)} className="btn-secondary w-full sm:w-auto">{t("recipient.cancel")}</button>}
        </div>
      </form>
    );
  }

  if (!recipient) return <p className="text-ink-muted">{t("recipient.none")}</p>;
  return (
    <div className="space-y-3">
      <dl className="grid gap-2 sm:grid-cols-2">
        <div><dt className="text-sm text-ink-muted">{t("recipient.name")}</dt><dd className="font-semibold">{recipient.full_name}</dd></div>
        <div><dt className="text-sm text-ink-muted">{t("recipient.phone")}</dt><dd className="font-semibold">{recipient.phone}</dd></div>
        {recipient.email && <div className="sm:col-span-2"><dt className="text-sm text-ink-muted">{t("recipient.email")}</dt><dd className="break-all font-semibold">{recipient.email}</dd></div>}
      </dl>
      {recipient.email && <p className="text-sm text-ink-muted">{recipient.notified_at ? t("recipient.emailed") : paid ? t("recipient.emailSending") : t("recipient.emailAfterPayment")}</p>}
      {trackUrl && (
        <div className="rounded-lg border border-line bg-surface p-3">
          <p className="text-sm font-semibold">{t("recipient.shareTitle")}</p>
          <p className="mt-1 text-sm text-ink-muted">{t("recipient.shareHint")}</p>
          <ShareButtons className="mt-2" url={trackUrl} text={t("recipient.whatsapp", { name: recipient.full_name.split(" ")[0], url: "" }).trim()} />
        </div>
      )}
      {editable && <button type="button" onClick={() => setEditing(true)} className="btn-ghost">{t("recipient.change")}</button>}
    </div>
  );
}
