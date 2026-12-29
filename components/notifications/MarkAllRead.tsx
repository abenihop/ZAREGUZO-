"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { markAllNotificationsRead } from "@/lib/notifications/actions";
import { toastError } from "@/lib/toast";
import { NOTIFICATIONS_CHANGED } from "@/lib/notifications/text";

export function MarkAllRead() {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      data-testid="mark-all-read"
      onClick={() =>
        start(async () => {
          const r = await markAllNotificationsRead();
          if (!r.ok) toastError();
          window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
          router.refresh();
        })
      }
      className="btn-secondary w-full text-sm sm:w-auto"
    >
      {t("notifications.markAllRead")}
    </button>
  );
}
