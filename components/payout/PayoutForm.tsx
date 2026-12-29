"use client";

import { BusyText } from "@/components/ui/BusyText";
import { toast } from "@/lib/toast";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { savePayoutDetails } from "@/lib/payouts/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { errorMessage, FieldError } from "@/components/post/shared";
import { CURRENCY_CODES, type CurrencyCode, type PayoutDetailsRow } from "@/types/database";

type Method = PayoutDetailsRow["method"];

export function PayoutForm({ current, defaultCurrency }: { current: PayoutDetailsRow | null; defaultCurrency: CurrencyCode }) {
  const t = useT();
  const router = useRouter();
  const [method, setMethod] = useState<Method>(current?.method ?? "bank_transfer");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (current && !window.confirm(t("payout.confirmChange"))) return;
        start(async () => {
          const res = await savePayoutDetails({
            method,
            currency: String(f.get("currency")) as CurrencyCode,
            accountName: String(f.get("accountName") ?? ""),
            details: String(f.get("details") ?? ""),
          });
          setFieldErrors(res.ok ? {} : (res.fieldErrors ?? {}));
          setMsg(res.ok ? { tone: "success", text: t("payout.saved") } : { tone: "error", text: errorMessage(t, res.error) });
          if (res.ok) {
            toast("toast.saved");
            router.refresh();
          }
        });
      }}
    >
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      <fieldset>
        <legend className="field-label">{t("payout.method")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["bank_transfer", "telebirr"] as const).map((m) => (
            <label
              key={m}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border bg-white px-3 py-2 ${method === m ? "border-brand-500 ring-2 ring-brand-500/30" : "border-line"}`}
            >
              <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} className="h-5 w-5 accent-brand-600" />
              <span className="font-semibold">{t(`match.payment.methods.${m}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="currency" className="field-label">
          {t("payout.currency")}
        </label>
        <select id="currency" name="currency" defaultValue={current?.currency ?? (method === "telebirr" ? "ETB" : defaultCurrency)} key={method} className="field-input">
          {CURRENCY_CODES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="accountName" className="field-label">
          {t("payout.accountName")}
        </label>
        <input id="accountName" name="accountName" required maxLength={120} defaultValue={current?.account_name ?? ""} autoComplete="name" className="field-input" />
        <FieldError errors={fieldErrors} name="accountName" />
      </div>
      <div>
        <label htmlFor="details" className="field-label">
          {method === "telebirr" ? t("payout.telebirrNumber") : t("payout.bankDetails")}
        </label>
        <textarea
          id="details"
          name="details"
          required
          rows={method === "telebirr" ? 2 : 4}
          maxLength={600}
          defaultValue={current?.method === method ? current.details : ""}
          key={`d-${method}`}
          placeholder={method === "telebirr" ? t("payout.telebirrPlaceholder") : t("payout.bankPlaceholder")}
          className="field-input min-h-24 font-mono"
        />
        <FieldError errors={fieldErrors} name="details" />
      </div>
      <p className="text-sm text-ink-muted">{t("payout.privacy")}</p>
      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("payout.save")}</BusyText>
      </button>
    </form>
  );
}
