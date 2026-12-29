"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { decideCancellation } from "@/lib/cancellations/actions";
import { FormAlert } from "@/components/auth/AuthShell";

type Choice = "full" | "partial" | "refuse";

/** Admin decision on a cancellation request: full refund, partial refund or refuse. */
export function DecideCancellation({ requestId, amount, currency }: { requestId: string; amount: number; currency: string }) {
  const router = useRouter();
  const [choice, setChoice] = useState<Choice>("full");
  const [refund, setRefund] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const partial = Number(refund);
  const partialOk = choice !== "partial" || (Number.isFinite(partial) && partial > 0 && partial < amount);
  const noteOk = choice !== "refuse" || note.trim().length >= 5;

  const options: { value: Choice; label: string; hint: string }[] = [
    { value: "full", label: `Approve, full refund (${currency} ${amount.toFixed(2)})`, hint: "The sender gets everything back. The space returns to the trip and the item opens again." },
    { value: "partial", label: "Approve, partial refund", hint: "The sender gets the amount you enter; the rest goes to the traveller for the space they held (record it under Payouts)." },
    { value: "refuse", label: "Refuse", hint: "The booking goes ahead and the payment stays in escrow. Both members get your reason." },
  ];

  return (
    <form
      className="space-y-3"
      data-testid="decide-cancellation"
      onSubmit={(e) => {
        e.preventDefault();
        if (!partialOk || !noteOk) return;
        start(async () => {
          setError(undefined);
          const r = await decideCancellation({
            requestId,
            approve: choice !== "refuse",
            refund: choice === "partial" ? partial : null,
            note,
          });
          if (r.ok) router.refresh();
          else setError(r.error);
        });
      }}
    >
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <fieldset className="space-y-2">
        <legend className="field-label">Decision</legend>
        {options.map((o) => (
          <label key={o.value} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${choice === o.value ? "border-brand-500 bg-info-bg" : "border-line bg-white"}`}>
            <input type="radio" name={`choice-${requestId}`} value={o.value} checked={choice === o.value} onChange={() => setChoice(o.value)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span>
              <span className="block font-bold">{o.label}</span>
              <span className="text-ink-muted">{o.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {choice === "partial" && (
        <div>
          <label htmlFor={`refund-${requestId}`} className="field-label">
            Refund to the sender ({currency}, less than {amount.toFixed(2)})
          </label>
          <input id={`refund-${requestId}`} inputMode="decimal" value={refund} onChange={(e) => setRefund(e.target.value)} className="field-input" />
          {refund && partialOk && <span className="field-hint">The traveller gets {currency} {(amount - partial).toFixed(2)}.</span>}
          {refund && !partialOk && <span className="field-hint text-danger">Enter an amount above 0 and below {amount.toFixed(2)}.</span>}
        </div>
      )}
      <div>
        <label htmlFor={`note-${requestId}`} className="field-label">
          {choice === "refuse" ? "Reason for refusing (both members receive it)" : "Note to both members (optional)"}
        </label>
        <textarea id={`note-${requestId}`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className="field-input py-2" />
      </div>
      <button type="submit" disabled={pending || !partialOk || !noteOk} className={choice === "refuse" ? "btn-secondary w-full" : "btn-primary w-full"}>
        <BusyText busy={pending} busyText={"Saving…"}>{choice === "refuse" ? "Refuse the request" : "Approve and refund"}</BusyText>
      </button>
    </form>
  );
}
