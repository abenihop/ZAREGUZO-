"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordPayout } from "@/lib/admin/actions";
import { FormAlert } from "@/components/auth/AuthShell";

type Existing = { paid_on: string; method: string; reference: string; amount: number; note: string | null } | null;

/** Admin: record how and when the traveller was paid. The traveller is emailed the first time. */
export function AdminPayoutForm({
  paymentId,
  defaultAmount,
  currency,
  defaultMethod,
  existing,
  today,
}: {
  paymentId: string;
  defaultAmount: number;
  currency: string;
  defaultMethod: "bank_transfer" | "telebirr" | "other";
  existing: Existing;
  today: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(!existing);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [pending, start] = useTransition();

  if (!editing && existing) {
    return (
      <div className="space-y-2">
        {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
        <button type="button" onClick={() => setEditing(true)} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">
          Correct this payout
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const r = await recordPayout({
            paymentId,
            paidOn: String(f.get("paidOn") ?? ""),
            method: String(f.get("method") ?? "") as "bank_transfer",
            reference: String(f.get("reference") ?? ""),
            amount: String(f.get("amount") ?? ""),
            note: String(f.get("note") ?? ""),
          });
          if (r.ok) {
            setMsg({ tone: "success", text: existing ? "Payout corrected." : "Payout recorded. The traveller has been emailed." });
            setEditing(false);
            router.refresh();
          } else setMsg({ tone: "error", text: r.error });
        });
      }}
    >
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`po-date-${paymentId}`} className="field-label">Paid on</label>
          <input id={`po-date-${paymentId}`} name="paidOn" type="date" required max={today} defaultValue={existing?.paid_on ?? today} className="field-input" />
        </div>
        <div>
          <label htmlFor={`po-method-${paymentId}`} className="field-label">Method</label>
          <select id={`po-method-${paymentId}`} name="method" defaultValue={existing?.method ?? defaultMethod} className="field-input">
            <option value="bank_transfer">Bank transfer</option>
            <option value="telebirr">telebirr</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label htmlFor={`po-ref-${paymentId}`} className="field-label">Transfer reference</label>
          <input id={`po-ref-${paymentId}`} name="reference" required minLength={2} maxLength={120} defaultValue={existing?.reference ?? ""} placeholder="e.g. BACS-77812" className="field-input" />
        </div>
        <div>
          <label htmlFor={`po-amount-${paymentId}`} className="field-label">Amount paid ({currency})</label>
          <input id={`po-amount-${paymentId}`} name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" required defaultValue={existing?.amount ?? defaultAmount} className="field-input" />
        </div>
      </div>
      <div>
        <label htmlFor={`po-note-${paymentId}`} className="field-label">Team note (optional, not shown to the traveller)</label>
        <input id={`po-note-${paymentId}`} name="note" maxLength={500} defaultValue={existing?.note ?? ""} className="field-input" />
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
          <BusyText busy={pending} busyText={"Saving…"}>{existing ? "Save correction" : "Record payout and email the traveller"}</BusyText>
        </button>
        {existing && (
          <button type="button" onClick={() => setEditing(false)} className="btn-secondary w-full sm:w-auto">Cancel</button>
        )}
      </div>
    </form>
  );
}
