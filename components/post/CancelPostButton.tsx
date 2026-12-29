"use client";

import { toast, toastError } from "@/lib/toast";
import { BusyText } from "@/components/ui/BusyText";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelPost } from "@/lib/marketplace/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { errorMessage } from "./shared";

/** "Cancel" with a second tap to confirm, for an open item or trip. */
export function CancelPostButton({ kind, id }: { kind: "item" | "trip"; id: string }) {
  const t = useT();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="inline-flex min-h-11 items-center text-sm font-semibold text-danger hover:underline">
        {t(kind === "item" ? "editPost.cancelItem" : "editPost.cancelTrip")}
      </button>
    );
  }
  return (
    <div className="w-full rounded-lg border border-danger/30 bg-danger-bg p-3 text-sm">
      <p className="font-semibold text-danger">{t(kind === "item" ? "editPost.confirmItem" : "editPost.confirmTrip")}</p>
      {error && <p className="mt-1 text-danger" role="alert">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await cancelPost(kind, id);
              if (r.ok) {
                toast("toast.postCancelled");
                router.refresh();
              } else {
                setError(errorMessage(t, r.error));
                toastError();
              }
            })
          }
          className="inline-flex min-h-11 items-center rounded-full bg-danger px-4 font-semibold text-white disabled:opacity-60"
        >
          <BusyText busy={pending} busyText={t("editPost.cancelling")}>{t("editPost.yesCancel")}</BusyText>
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 font-semibold">
          {t("editPost.keep")}
        </button>
      </div>
    </div>
  );
}
