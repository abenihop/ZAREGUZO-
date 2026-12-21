"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewKyc } from "@/lib/admin/actions";
import { FormAlert } from "@/components/auth/AuthShell";

export function KycDecision({ userId, fullName }: { userId: string; fullName: string }) {
  const router = useRouter();
  const [nameMatches, setNameMatches] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const decide = (decision: "approved" | "rejected") =>
    start(async () => {
      setError(undefined);
      const r = await reviewKyc({ userId, decision, reason, nameMatches });
      if (r.ok) router.refresh();
      else setError(r.error);
    });

  return (
    <div className="space-y-3">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <label className="flex min-h-11 items-start gap-3 rounded-lg border border-line bg-white p-3 text-sm">
        <input type="checkbox" checked={nameMatches} onChange={(e) => setNameMatches(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
        <span>
          The name on the document matches <strong>{fullName || "the account"}</strong>, the photo is clear and the document is not expired.
        </span>
      </label>
      <button type="button" disabled={pending || !nameMatches} onClick={() => decide("approved")} className="btn-primary w-full sm:w-auto">
        ✅ Approve
      </button>
      <div>
        <label htmlFor={`reason-${userId}`} className="field-label">
          Or reject, with a reason the user will see
        </label>
        <textarea
          id={`reason-${userId}`}
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="field-input py-2"
          placeholder="e.g. The photo is blurred — please upload a clearer picture."
        />
      </div>
      <button type="button" disabled={pending || reason.trim().length < 5} onClick={() => decide("rejected")} className="btn-secondary w-full border-danger/40 text-danger sm:w-auto">
        Reject
      </button>
    </div>
  );
}
