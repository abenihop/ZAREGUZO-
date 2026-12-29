"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resolveDispute } from "@/lib/admin/actions";
import { FormAlert } from "@/components/auth/AuthShell";
import type { DisputeStatus } from "@/types/database";

const OUTCOMES: { value: DisputeStatus; label: string; hint: string }[] = [
  { value: "resolved_traveler", label: "Traveller wins", hint: "The booking returns to its last step; escrow releases as normal after collection." },
  { value: "resolved_sender", label: "Sender wins", hint: "The payment is refunded to the sender." },
  { value: "resolved_split", label: "Split", hint: "Settle the split manually with the payment provider, then record it in the notes." },
  { value: "closed", label: "Close, no action", hint: "The dispute was withdrawn or not valid." },
];

export function ResolveDispute({ disputeId, status }: { disputeId: string; status: DisputeStatus }) {
  const router = useRouter();
  const [outcome, setOutcome] = useState<DisputeStatus>("resolved_traveler");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const go = (o: DisputeStatus) =>
    start(async () => {
      setError(undefined);
      const r = await resolveDispute({ disputeId, outcome: o, notes });
      if (r.ok) router.refresh();
      else setError(r.error);
    });

  return (
    <div className="space-y-4">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {status === "open" && (
        <button type="button" disabled={pending} onClick={() => go("under_review")} className="btn-secondary w-full">
          Mark as under review
        </button>
      )}
      <fieldset className="space-y-2">
        <legend className="field-label">Outcome</legend>
        {OUTCOMES.map((o) => (
          <label key={o.value} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${outcome === o.value ? "border-brand-500 bg-info-bg" : "border-line bg-white"}`}>
            <input type="radio" name="outcome" checked={outcome === o.value} onChange={() => setOutcome(o.value)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span>
              <span className="block font-bold">{o.label}</span>
              <span className="text-ink-muted">{o.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="notes" className="field-label">Decision notes (both people receive these by email)</label>
        <textarea id="notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} className="field-input py-2" />
      </div>
      <button type="button" disabled={pending || notes.trim().length < 5} onClick={() => go(outcome)} className="btn-primary w-full">
        <BusyText busy={pending} busyText={"Saving…"}>{"Resolve dispute"}</BusyText>
      </button>
    </div>
  );
}
