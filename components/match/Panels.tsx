"use client";

import { formatDateTime } from "@/lib/format";
import { BusyText } from "@/components/ui/BusyText";
import { useState } from "react";
import { Check, Copy, Star } from "lucide-react";
import { toast } from "@/lib/toast";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import {
  adminMarkPaid,
  cancelBooking,
  choosePaymentMethod,
  confirmHandoverWithCode,
  leaveReview,
  markInTransit,
  openDispute,
  reportPaymentSent,
  shareContactDetails,
} from "@/lib/marketplace/match-actions";
import type { PaymentMethod } from "@/types/database";
import type { MessageKey } from "@/lib/i18n/translate";
import { useAction } from "./useAction";
import { createClient } from "@/lib/supabase/client";

const ENABLED: PaymentMethod[] = ["bank_transfer", "telebirr", "cash"];
const ALL: PaymentMethod[] = ["telebirr", "chapa", "paypal", "card", "bank_transfer", "cash"];

/** Sender picks a method; the manual provider then shows how to pay. */
export function PaymentChooser({
  matchId,
  current,
  reference,
  available,
  currency,
  amount,
}: {
  matchId: string;
  current: PaymentMethod | null;
  reference: string;
  /** The agreed amount, formatted, e.g. "£50.00". */
  amount: string;
  /** Methods with payment details set up for this booking's currency. */
  available: PaymentMethod[];
  currency: string;
}) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  const usable = ENABLED.filter((m) => available.includes(m));
  // One way to pay: choose it already, so the sender has one tap less.
  const [method, setMethod] = useState<PaymentMethod | null>(current && usable.includes(current) ? current : usable.length === 1 ? usable[0] : null);
  // Payments default to bank transfer in the database, so always let the sender choose first.
  const [showing, setShowing] = useState<PaymentMethod | null>(null);
  const [accounts, setAccounts] = useState<{ label: string; details: string; notes: string | null }[]>([]);

  if (showing) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-line bg-white p-4">
          <p className="text-sm text-ink-muted">{t("match.payment.reference")}</p>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-2xl font-extrabold tracking-wider" data-testid="pay-reference">{reference}</p>
            <CopyButton text={reference} label={t("match.payment.copyReference")} done="toast.referenceCopied" testId="copy-reference" />
          </div>
          <p className="mt-3 text-sm text-ink-muted">{t("match.payment.amountLabel")}</p>
          <p className="text-xl font-bold" data-testid="pay-amount">{amount}</p>
        </div>
        <div>
          <p className="font-bold">
            {t("match.payment.instructions")} · {t(`match.payment.methods.${showing}`)}
          </p>
          {accounts.length > 0 ? (
            <div className="mt-2 space-y-2">
              {accounts.map((a) => (
                <div key={a.label + a.details} className="rounded-lg border border-line bg-white p-4">
                  <p className="font-semibold">{a.label}</p>
                  <p className="mt-1 whitespace-pre-line break-words font-mono text-sm">{a.details}</p>
                  {a.notes && <p className="mt-2 text-sm text-ink-muted">{a.notes}</p>}
                </div>
              ))}
              <CopyButton
                full
                testId="copy-payment"
                label={t("match.payment.copyDetails")}
                done="toast.paymentCopied"
                text={[
                  `${t("match.payment.reference")}: ${reference}`,
                  `${t("match.payment.amountLabel")}: ${amount}`,
                  ...accounts.map((a) => `${a.label}\n${a.details}`),
                  t("match.payment.howTo.quote", { ref: reference }),
                ].join("\n\n")}
              />
              <ul className="list-disc space-y-1 pl-5 text-sm">
                <li className="font-semibold">{t("match.payment.howTo.quote", { ref: reference })}</li>
                <li>{t("match.payment.emailed")}</li>
                <li>{t("match.payment.neverDirect")}</li>
              </ul>
            </div>
          ) : (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              <li>{t(`match.payment.howTo.${showing as "bank_transfer" | "telebirr" | "cash"}`)}</li>
              <li>{t("match.payment.howTo.quote", { ref: reference })}</li>
            </ul>
          )}
        </div>
        <p className="text-sm text-ink-muted">{t("match.payment.waiting")}</p>
        {accounts.length > 0 && <ReportPaidForm matchId={matchId} />}
        <button type="button" onClick={() => setShowing(null)} className="btn-ghost text-sm">
          {t("match.payment.changeMethod")}
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (method)
          run(
            () => choosePaymentMethod({ matchId, method }),
            (r) => {
              setAccounts(r.ok ? (r.data?.accounts ?? []) : []);
              setShowing(method);
            },
          );
      }}
    >
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {usable.length === 0 && <FormAlert tone="error">{t("match.payment.noneAvailable", { currency })}</FormAlert>}
      <fieldset>
        <legend className="field-label">{t("match.payment.choose")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {ALL.map((m) => {
            const enabled = usable.includes(m);
            return (
              <label
                key={m}
                className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 py-2 ${
                  !enabled ? "cursor-not-allowed bg-surface opacity-60" : "cursor-pointer bg-white"
                } ${method === m ? "border-brand-500 ring-2 ring-brand-500/30" : "border-line"}`}
              >
                <input type="radio" name="method" value={m} disabled={!enabled} checked={method === m} onChange={() => setMethod(m)} className="h-5 w-5 accent-brand-600" />
                <span className="flex-1 font-semibold">{t(`match.payment.methods.${m}`)}</span>
                {!enabled && <span className="badge-warning">{ENABLED.includes(m) ? t("match.payment.notAvailable") : t("match.payment.comingSoon")}</span>}
              </label>
            );
          })}
        </div>
      </fieldset>
      <button type="submit" disabled={!method || pending} className="btn-primary w-full sm:w-auto">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("match.payment.continue")}</BusyText>
      </button>
    </form>
  );
}

/** Copies text to the clipboard (with a fallback for older phones) and shows a toast. */
function CopyButton({ text, label, done, testId, full }: { text: string; label: string; done: MessageKey; testId: string; full?: boolean }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopied(true);
    toast(done);
    setTimeout(() => setCopied(false), 2500);
  }
  return (
    <button type="button" onClick={copy} data-testid={testId} className={`btn-secondary text-sm ${full ? "w-full" : ""}`}>
      {copied ? <Check aria-hidden className="h-4 w-4 text-success" /> : <Copy aria-hidden className="h-4 w-4" />}
      {copied ? t("match.payment.copied") : label}
    </button>
  );
}

export function CancelBookingButton({ matchId, label, success = "toast.bookingCancelled" }: { matchId: string; label: string; success?: MessageKey }) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  return (
    <div className="space-y-2">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <button
        type="button"
        disabled={pending}
        onClick={() => window.confirm(`${label}?`) && run(() => cancelBooking(matchId), undefined, success)}
        className="btn-danger"
      >
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{label}</BusyText>
      </button>
    </div>
  );
}

/** Traveller enters the sender's drop-off code, or the recipient's collection code. */
export function HandoverCodeForm({ matchId, type }: { matchId: string; type: "drop_off" | "collection" }) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  const [code, setCode] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => confirmHandoverWithCode({ matchId, type, code }), () => setCode(""), "toast.handoverConfirmed");
      }}
    >
      <p className="text-sm">{type === "drop_off" ? t("match.handover.dropOffPrompt") : t("match.handover.collectionPrompt")}</p>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor={`code-${type}`} className="field-label">
            {t("match.handover.codeLabel")}
          </label>
          <input
            id={`code-${type}`}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            required
            className="field-input font-mono text-xl tracking-[0.4em]"
          />
        </div>
        <button type="submit" disabled={pending || code.length !== 6} className="btn-primary">
          <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{type === "drop_off" ? t("match.handover.confirmDropOff") : t("match.handover.confirmCollection")}</BusyText>
        </button>
      </div>
    </form>
  );
}

export function InTransitButton({ matchId }: { matchId: string }) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  return (
    <div className="space-y-2">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <button type="button" disabled={pending} onClick={() => run(() => markInTransit(matchId), undefined, "toast.saved")} className="btn-secondary w-full sm:w-auto">
        {t("match.handover.markInTransit")}
      </button>
    </div>
  );
}

export function ShareContactButton({ matchId }: { matchId: string }) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  return (
    <div className="space-y-2">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <button type="button" disabled={pending} onClick={() => run(() => shareContactDetails(matchId), undefined, "toast.saved")} className="btn-primary w-full sm:w-auto">
        {t("match.contact.share")}
      </button>
    </div>
  );
}

export function DisputeForm({ matchId, userId }: { matchId: string; userId: string }) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [uploadError, setUploadError] = useState<string>();
  const [uploading, setUploading] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-danger">
        {t("match.dispute.button")}
      </button>
    );
  }

  async function upload(): Promise<string[] | null> {
    try {
      const supabase = createClient();
      const paths: string[] = [];
      for (const file of files) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = `${matchId}/${userId}/${crypto.randomUUID()}.${ext}`;
        const { error: e } = await supabase.storage.from("dispute-evidence").upload(path, file, { contentType: file.type, upsert: false });
        if (e) return null;
        paths.push(path);
      }
      return paths;
    } catch {
      return null;
    }
  }

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const reason = String(new FormData(e.currentTarget).get("reason") ?? "");
        setUploadError(undefined);
        setUploading(true);
        const evidence = await upload();
        setUploading(false);
        if (!evidence) return setUploadError(t("match.dispute.uploadFailed"));
        run(() => openDispute({ matchId, reason, evidence }), undefined, "toast.disputeOpened");
      }}
    >
      {(error || uploadError) && <FormAlert tone="error">{uploadError ?? error}</FormAlert>}
      <div>
        <label htmlFor="reason" className="field-label">
          {t("match.dispute.reason")}
        </label>
        <textarea id="reason" name="reason" required minLength={10} maxLength={2000} rows={4} className="field-input py-3" aria-describedby="reason-hint" />
        <span id="reason-hint" className="field-hint">
          {t("match.dispute.reasonHint")}
        </span>
      </div>
      <div>
        <label htmlFor="evidence" className="field-label">
          {t("match.dispute.evidence")}
        </label>
        <input
          id="evidence"
          type="file"
          multiple
          accept="image/*,application/pdf"
          onChange={(e) => {
            const picked = [...(e.target.files ?? [])].filter((f) => f.size <= 15 * 1024 * 1024).slice(0, 5);
            setFiles(picked);
          }}
          className="block min-h-11 w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border file:border-line file:bg-white file:px-4 file:font-semibold"
        />
        <span className="field-hint">{t("match.dispute.evidenceHint")}</span>
      </div>
      <button type="submit" disabled={pending || uploading} className="btn-danger-solid w-full sm:w-auto">
        <BusyText busy={pending || uploading} busyText={t("home.quickPost.submitting")}>{t("match.dispute.submit")}</BusyText>
      </button>
    </form>
  );
}

export function ReviewForm({
  matchId,
  name,
  publicNote = false,
  tags = [],
  membersNote = false,
}: {
  matchId: string;
  name: string;
  publicNote?: boolean;
  /** Quick tags to offer (who is being reviewed decides which). */
  tags?: readonly string[];
  /** The review shows on the sender's profile to signed-in members. */
  membersNote?: boolean;
}) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  const [rating, setRating] = useState(5);
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const comment = String(new FormData(e.currentTarget).get("comment") ?? "");
        run(() => leaveReview({ matchId, rating, comment, tags: picked }), undefined, "toast.reviewSent");
      }}
    >
      <h3 className="font-bold">{t("match.review.title", { name })}</h3>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div role="radiogroup" aria-label={t("match.review.title", { name })} className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={t("match.review.star", { n })}
            onClick={() => setRating(n)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-surface"
          >
            <Star aria-hidden className={`h-7 w-7 ${n <= rating ? "fill-accent-500 text-accent-500" : "text-line"}`} />
          </button>
        ))}
      </div>
      {tags.length > 0 && (
        <fieldset>
          <legend className="field-label">{t("match.review.tagsLabel")}</legend>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => {
              const on = picked.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(on ? picked.filter((x) => x !== tag) : [...picked, tag])}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${on ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white"}`}
                >
                  {on && <Check aria-hidden className="mr-1.5 h-4 w-4" strokeWidth={2.5} />}
                  {t(`reviewTags.${tag}` as Parameters<typeof t>[0])}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <div>
        <label htmlFor="comment" className="field-label">
          {t("match.review.comment")}
        </label>
        <textarea id="comment" name="comment" maxLength={1000} rows={2} className="field-input py-3" aria-describedby={publicNote || membersNote ? "comment-public" : undefined} />
        {(publicNote || membersNote) && (
          <p id="comment-public" className="mt-1 text-xs text-ink-muted">{publicNote ? t("match.review.public") : t("match.review.membersOnly")}</p>
        )}
      </div>
      <button type="submit" disabled={pending} className="btn-primary">
        {t("match.review.submit")}
      </button>
    </form>
  );
}

/** Admin-only test tool: confirm a manual payment arrived (ManualPaymentProvider). */
/** "I've paid": tells the Zareguzo team which payment to look for. */
function ReportPaidForm({ matchId }: { matchId: string }) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  return (
    <form
      className="space-y-3 rounded-lg border border-brand-500/40 bg-info-bg p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(() => reportPaymentSent({ matchId, note: String(f.get("note") ?? "") }), undefined, "toast.paymentMarked");
      }}
    >
      <p className="font-bold">{t("match.payment.report.title")}</p>
      <p className="text-sm">{t("match.payment.report.body")}</p>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div>
        <label htmlFor="paid-note" className="field-label">
          {t("match.payment.report.noteLabel")}
        </label>
        <input id="paid-note" name="note" maxLength={200} placeholder={t("match.payment.report.notePlaceholder")} className="field-input" />
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("match.payment.report.button")}</BusyText>
      </button>
    </form>
  );
}

/** Shown to the sender after they've said they paid, until an admin confirms it. */
export function PaymentReported({ reference, method, reportedAt, note }: { reference: string; method: PaymentMethod; reportedAt: string; note: string | null }) {
  const { t, locale } = useLanguage();
  const when = formatDateTime(reportedAt, locale, locale === "am" ? "Africa/Addis_Ababa" : "Europe/London");
  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-success-bg px-4 py-3 text-success">
        <p className="font-bold">{t("match.payment.report.doneTitle")}</p>
        <p className="mt-1 text-sm text-ink">{t("match.payment.report.doneBody")}</p>
      </div>
      <dl className="grid gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-white p-3">
          <dt className="text-ink-muted">{t("match.payment.reference")}</dt>
          <dd className="font-mono font-bold">{reference}</dd>
        </div>
        <div className="rounded-lg border border-line bg-white p-3">
          <dt className="text-ink-muted">{t("match.payment.report.method")}</dt>
          <dd className="font-bold">{t(`match.payment.methods.${method}`)}</dd>
        </div>
        <div className="rounded-lg border border-line bg-white p-3">
          <dt className="text-ink-muted">{t("match.payment.report.reportedAt")}</dt>
          <dd className="font-bold">{when}</dd>
        </div>
      </dl>
      {note && <p className="break-words text-sm text-ink-muted">{t("match.payment.report.yourNote", { note })}</p>}
      <p className="text-sm text-ink-muted">{t("match.payment.report.detailsInEmail")}</p>
    </div>
  );
}

export function AdminMarkPaid({ paymentId, method, defaultReference }: { paymentId: string; method: PaymentMethod | null; defaultReference?: string | null }) {
  const { t } = useLanguage();
  const { run, error, pending } = useAction();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(() => adminMarkPaid({ paymentId, method: f.get("method") as PaymentMethod, reference: String(f.get("reference") ?? "") }), undefined, "toast.paymentMarked");
      }}
    >
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="admin-method" className="field-label">
            {t("match.admin.method")}
          </label>
          <select id="admin-method" name="method" defaultValue={method ?? "bank_transfer"} className="field-input">
            {ALL.map((m) => (
              <option key={m} value={m}>
                {t(`match.payment.methods.${m}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="admin-ref" className="field-label">
            {t("match.admin.reference")}
          </label>
          <input id="admin-ref" name="reference" maxLength={120} defaultValue={defaultReference?.slice(0, 120) ?? ""} className="field-input" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn-primary">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("match.admin.submit")}</BusyText>
      </button>
    </form>
  );
}
