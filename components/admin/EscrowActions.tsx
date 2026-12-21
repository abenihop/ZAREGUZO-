"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { refundPayment, releasePayment } from "@/lib/admin/actions";
import { FormAlert } from "@/components/auth/AuthShell";

/** Admin escrow controls for a payment held in escrow. The database enforces the release rules. */
export function EscrowActions({ paymentId, canRelease, releaseNote }: { paymentId: string; canRelease: boolean; releaseNote: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const go = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(undefined);
      const r = await fn();
      if (r.ok) router.refresh();
      else setError(r.error);
    });

  return (
    <div className="space-y-4">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div>
        <button type="button" disabled={pending || !canRelease} onClick={() => go(() => releasePayment(paymentId))} className="btn-primary w-full sm:w-auto">
          Release to traveller
        </button>
        <p className="mt-1 text-sm text-ink-muted">{releaseNote}</p>
      </div>
      <div>
        <label htmlFor="refund-reason" className="field-label">Refund to sender — reason</label>
        <textarea id="refund-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="field-input py-2" />
        <button
          type="button"
          disabled={pending || reason.trim().length < 5}
          onClick={() => go(() => refundPayment({ paymentId, reason }))}
          className="btn-secondary mt-2 w-full border-danger/40 text-danger sm:w-auto"
        >
          Refund
        </button>
      </div>
    </div>
  );
}
