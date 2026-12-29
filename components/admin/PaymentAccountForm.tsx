"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { savePaymentAccount } from "@/lib/admin/actions";
import { FormAlert } from "@/components/auth/AuthShell";
import { CURRENCY_CODES, type PaymentAccountRow } from "@/types/database";

const PLACEHOLDERS = {
  bank_transfer: "Account name: Zareguzo Ltd\nSort code: 00-00-00\nAccount number: 00000000\nIBAN: GB00 0000 0000 0000 0000 00",
  telebirr: "Merchant name: Zareguzo\nMerchant (short) code: 000000",
  cash: "Zareguzo Hub, Bole Road, Addis Ababa\nMon–Sat 9:00–18:00",
};

export function PaymentAccountForm({ account }: { account?: PaymentAccountRow }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [method, setMethod] = useState<PaymentAccountRow["method"]>(account?.method ?? "bank_transfer");
  const [pending, start] = useTransition();
  const id = account?.id ?? "new";

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const v = (k: string) => String(f.get(k) ?? "");
        if (account && account.details !== v("details") && !window.confirm("Change these payment details? Senders who already have the old details will need to be told.")) return;
        start(async () => {
          const r = await savePaymentAccount({
            id: account?.id,
            method,
            currency: v("currency") as (typeof CURRENCY_CODES)[number] | "",
            label: v("label"),
            details: v("details"),
            notes: v("notes"),
            active: f.get("active") === "on",
            sortOrder: Number(v("sortOrder") || 0),
          });
          setMsg(r.ok ? { tone: "success", text: "Saved." } : { tone: "error", text: r.error });
          if (r.ok) {
            if (!account) form.reset();
            router.refresh();
          }
        });
      }}
    >
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`${id}-method`} className="field-label">Method</label>
          <select id={`${id}-method`} value={method} onChange={(e) => setMethod(e.target.value as PaymentAccountRow["method"])} className="field-input">
            <option value="bank_transfer">Bank transfer</option>
            <option value="telebirr">telebirr</option>
            <option value="cash">Cash at a hub</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-currency`} className="field-label">Currency</label>
          <select id={`${id}-currency`} name="currency" defaultValue={account?.currency ?? ""} className="field-input">
            <option value="">Any currency</option>
            {CURRENCY_CODES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-sortOrder`} className="field-label">Order</label>
          <input id={`${id}-sortOrder`} name="sortOrder" type="number" min={0} max={999} defaultValue={account?.sort_order ?? 0} className="field-input" />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-label`} className="field-label">Name shown to senders</label>
        <input id={`${id}-label`} name="label" defaultValue={account?.label ?? ""} placeholder="UK bank account (GBP)" className="field-input" />
      </div>
      <div>
        <label htmlFor={`${id}-details`} className="field-label">Payment details (one per line)</label>
        <textarea id={`${id}-details`} name="details" rows={5} defaultValue={account?.details ?? ""} placeholder={PLACEHOLDERS[method]} className="field-input py-2 font-mono" />
        <span className="field-hint">Shown exactly as written on the booking page and in the payment email. The booking reference is added automatically.</span>
      </div>
      <div>
        <label htmlFor={`${id}-notes`} className="field-label">Extra note for senders (optional)</label>
        <input id={`${id}-notes`} name="notes" defaultValue={account?.notes ?? ""} placeholder="Transfers usually arrive within 2 hours." className="field-input" />
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="active" defaultChecked={account?.active ?? true} className="h-5 w-5 accent-brand-600" />
        <span className="font-semibold">Active (shown to senders)</span>
      </label>
      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        <BusyText busy={pending} busyText={"Saving…"}>{account ? "Save changes" : "Add payment details"}</BusyText>
      </button>
    </form>
  );
}
