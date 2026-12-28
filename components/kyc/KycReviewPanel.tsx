"use client";

import { CheckCircle2 } from "lucide-react";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewKyc, setKycCheck, setKycNotes } from "@/lib/kyc/review-actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import type { KycCheck } from "@/types/database";

const REASONS = ["reject_face", "reject_blurry", "reject_name", "reject_expired", "reject_noSelfie"] as const;

export function KycReviewPanel(props: {
  userId: string;
  documentId: string | null;
  fullName: string;
  isFayda: boolean;
  hasSelfie: boolean;
  checks: Record<KycCheck, boolean>;
  notes: string;
}) {
  const t = useT();
  const router = useRouter();
  const [checks, setChecks] = useState(props.checks);
  const [reasonKey, setReasonKey] = useState<(typeof REASONS)[number] | "other" | "">("");
  const [custom, setCustom] = useState("");
  const [notes, setNotes] = useState(props.notes);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [pending, start] = useTransition();

  const required: KycCheck[] = props.isFayda ? ["name_match_confirmed", "face_match_confirmed"] : ["name_match_confirmed", "expiry_checked", "face_match_confirmed"];
  const canApprove = props.hasSelfie && !!props.documentId && required.every((c) => checks[c]);
  const reason = reasonKey === "other" ? custom.trim() : reasonKey ? t(`kyc.admin.${reasonKey}`) : "";

  function toggle(check: KycCheck, value: boolean) {
    if (!props.documentId) return;
    setChecks((c) => ({ ...c, [check]: value }));
    start(async () => {
      const r = await setKycCheck({ documentId: props.documentId!, check, value });
      if (!r.ok) {
        setChecks((c) => ({ ...c, [check]: !value }));
        setMsg({ tone: "error", text: r.error });
      }
    });
  }

  const decide = (decision: "approved" | "rejected") =>
    start(async () => {
      setMsg(undefined);
      const r = await reviewKyc({ userId: props.userId, decision, reason });
      if (r.ok) router.refresh();
      else setMsg({ tone: "error", text: r.error });
    });

  const box = (check: KycCheck, label: string, disabled = false, note?: string) => (
    <label className={`flex min-h-11 items-start gap-3 rounded-lg border p-3 text-sm ${checks[check] ? "border-success/40 bg-success-bg" : "border-line bg-white"} ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        checked={checks[check]}
        disabled={disabled || pending || !props.documentId}
        onChange={(e) => toggle(check, e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600"
      />
      <span>
        {label}
        {note && <span className="block text-xs text-ink-muted">{note}</span>}
      </span>
    </label>
  );

  return (
    <div className="space-y-3">
      <p className="rounded-lg border border-info/20 bg-info-bg p-3 text-sm text-info">{t("kyc.admin.hint")}</p>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {!props.hasSelfie && <FormAlert tone="error">{t("kyc.admin.no_selfie")}</FormAlert>}

      <fieldset className="space-y-2">
        <legend className="sr-only">Checks</legend>
        {box("name_match_confirmed", t("kyc.admin.check_name"), false, `${t("kyc.admin.account_name")}: ${props.fullName || "—"}`)}
        {box("expiry_checked", t("kyc.admin.check_expiry"), props.isFayda, props.isFayda ? t("kyc.admin.fayda_skip") : undefined)}
        {box("face_match_confirmed", t("kyc.admin.check_face"), !props.hasSelfie)}
      </fieldset>

      <button type="button" disabled={pending || !canApprove} onClick={() => decide("approved")} className="btn-primary w-full">
        <CheckCircle2 aria-hidden className="h-5 w-5" strokeWidth={2} /> {t("kyc.admin.approve")}
      </button>

      <div className="border-t border-line pt-3">
        <label htmlFor={`reason-${props.userId}`} className="field-label">{t("kyc.admin.reject_label")}</label>
        <select id={`reason-${props.userId}`} value={reasonKey} onChange={(e) => setReasonKey(e.target.value as typeof reasonKey)} className="field-input mt-1">
          <option value="">—</option>
          {REASONS.map((r) => (
            <option key={r} value={r}>{t(`kyc.admin.${r}`)}</option>
          ))}
          <option value="other">{t("kyc.admin.reject_other")}</option>
        </select>
        {reasonKey === "other" && (
          <textarea
            aria-label={t("kyc.admin.reject_custom")}
            placeholder={t("kyc.admin.reject_custom")}
            rows={2}
            maxLength={1000}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            className="field-input mt-2 py-2"
          />
        )}
        <button type="button" disabled={pending || reason.length < 5} onClick={() => decide("rejected")} className="btn-secondary mt-2 w-full border-danger/40 text-danger">
          {t("kyc.admin.reject")}
        </button>
      </div>

      {props.documentId && (
        <div className="border-t border-line pt-3">
          <label htmlFor={`notes-${props.userId}`} className="field-label">{t("kyc.admin.notes")}</label>
          <textarea id={`notes-${props.userId}`} rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className="field-input mt-1 py-2" />
          <button
            type="button"
            disabled={pending || notes === props.notes}
            onClick={() =>
              start(async () => {
                const r = await setKycNotes({ documentId: props.documentId!, notes });
                setMsg(r.ok ? { tone: "success", text: t("kyc.admin.notes_saved") } : { tone: "error", text: r.error });
                if (r.ok) router.refresh();
              })
            }
            className="btn-secondary mt-2 w-full sm:w-auto"
          >
            {t("kyc.admin.notes_save")}
          </button>
        </div>
      )}
    </div>
  );
}
