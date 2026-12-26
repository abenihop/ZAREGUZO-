"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setReviewHidden } from "@/lib/admin/actions";

/** Hide a review from the public profile (with a reason), or show it again. */
export function ReviewModeration({ reviewId, userId, hidden }: { reviewId: string; userId: string; hidden: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const go = (h: boolean) =>
    start(async () => {
      setError(undefined);
      const r = await setReviewHidden({ reviewId, userId, hidden: h, reason });
      if (r.ok) { setOpen(false); setReason(""); router.refresh(); }
      else setError(r.error);
    });

  if (hidden) {
    return (
      <button type="button" disabled={pending} onClick={() => go(false)} className="btn-secondary mt-2 w-full px-3 text-sm sm:w-auto">
        Show again
      </button>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary mt-2 w-full border-danger/40 px-3 text-sm text-danger sm:w-auto">
        Hide from profile
      </button>
    );
  }
  return (
    <div className="mt-2 space-y-2">
      <label htmlFor={`hide-${reviewId}`} className="field-label">Reason (kept in the audit log)</label>
      <input id={`hide-${reviewId}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="field-input" placeholder="e.g. Contains a phone number" />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" disabled={pending || reason.trim().length < 3} onClick={() => go(true)} className="btn-secondary w-full border-danger/40 px-3 text-sm text-danger sm:w-auto">
          Hide review
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary w-full px-3 text-sm sm:w-auto">Cancel</button>
      </div>
    </div>
  );
}
