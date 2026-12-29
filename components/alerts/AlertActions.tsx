"use client";

import { toast, toastError } from "@/lib/toast";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteRouteAlert, setRouteAlertActive } from "@/lib/route-alerts/actions";
import { useT } from "@/components/i18n/LanguageProvider";

export function AlertActions({ id, active, expired }: { id: string; active: boolean; expired: boolean }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      const r = (await fn()) as { ok?: boolean } | undefined;
      if (r && r.ok === false) toastError();
      else toast("toast.saved");
      router.refresh();
    });
  return (
    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
      {!expired && (
        <button type="button" disabled={pending} onClick={() => run(() => setRouteAlertActive(id, !active))} className="btn-secondary w-full px-3 text-sm sm:w-auto">
          {active ? t("alerts.pause") : t("alerts.resume")}
        </button>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => confirm(t("alerts.deleteConfirm")) && run(() => deleteRouteAlert(id))}
        className="btn-secondary w-full border-danger/40 px-3 text-sm text-danger sm:w-auto"
      >
        {t("alerts.delete")}
      </button>
    </div>
  );
}
