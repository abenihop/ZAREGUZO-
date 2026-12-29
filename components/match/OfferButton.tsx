"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useRouter } from "next/navigation";
import { offerToCarry } from "@/lib/marketplace/match-actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { useAction } from "./useAction";

/** Traveller offers to carry a parcel; opens the new booking on success. */
export function OfferButton({ tripId, itemId, label }: { tripId: string; itemId: string; label: string }) {
  const t = useT();
  const router = useRouter();
  const { run, error, pending } = useAction();
  return (
    <div className="space-y-2">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => offerToCarry({ tripId, itemId }), (r) => r.ok && r.data && router.push(`/dashboard/matches/${r.data}?offered=1`))}
        className="btn-primary w-full"
      >
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{label}</BusyText>
      </button>
    </div>
  );
}
