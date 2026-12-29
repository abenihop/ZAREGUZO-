"use client";

import { toast, toastError } from "@/lib/toast";
import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateTravelConfirmations } from "@/lib/kyc/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { errorMessage } from "@/components/post/shared";

/** Two separate ticks: a traveller confirms each one on its own. */
export function TravelChecks({ visa, routeDocument }: { visa: boolean; routeDocument: boolean }) {
  const t = useT();
  const router = useRouter();
  const [v, setV] = useState(visa);
  const [r, setR] = useState(routeDocument);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [pending, start] = useTransition();
  const changed = v !== visa || r !== routeDocument;

  return (
    <div className="space-y-3">
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      <label className="flex min-h-11 items-start gap-3 rounded-card border border-line bg-white p-3">
        <input type="checkbox" checked={v} onChange={(e) => setV(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
        <span>{t("post.trip.visa")}</span>
      </label>
      <label className="flex min-h-11 items-start gap-3 rounded-card border border-line bg-white p-3">
        <input type="checkbox" checked={r} onChange={(e) => setR(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
        <span>{t("post.trip.routeDoc")}</span>
      </label>
      <button
        type="button"
        disabled={!changed || pending}
        onClick={() =>
          start(async () => {
            const res = await updateTravelConfirmations({ visa: v, routeDocument: r });
            setMsg(res.ok ? { tone: "success", text: t("kycPage.checksSaved") } : { tone: "error", text: errorMessage(t, res.error) });
            if (res.ok) {
              toast("toast.saved");
              router.refresh();
            } else toastError();
          })
        }
        className="btn-secondary w-full sm:w-auto"
      >
        <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{t("kycPage.saveChecks")}</BusyText>
      </button>
    </div>
  );
}
