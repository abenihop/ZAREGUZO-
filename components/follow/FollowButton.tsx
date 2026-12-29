"use client";

import { toast, toastError } from "@/lib/toast";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { setFollow } from "@/lib/marketplace/follow-actions";
import type { MessageKey } from "@/lib/i18n/translate";

/** ♥ Follow / Following on a traveller profile. Logged-out visitors go to login. */
export function FollowButton({ travellerId, following, loggedIn, name }: { travellerId: string; following: boolean; loggedIn: boolean; name: string }) {
  const t = useT();
  const router = useRouter();
  const [on, setOn] = useState(following);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const toggle = () => {
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent(`/travellers/${travellerId}`)}`);
      return;
    }
    start(async () => {
      setError(undefined);
      const r = await setFollow(travellerId, !on);
      if (r.ok) {
        setOn(!on);
        toast("toast.saved");
      } else {
        setError(t(`follow.errors.${r.error ?? "failed"}` as MessageKey));
        toastError();
      }
    });
  };

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={on}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold ${on ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white hover:border-brand-500"}`}
      >
        <Heart aria-hidden className={`h-4 w-4 ${on ? "fill-brand-600 text-brand-600" : ""}`} />
        {on ? t("follow.following") : t("follow.follow")}
      </button>
      <p className="mt-1 text-sm text-ink-muted" aria-live="polite">
        {error ?? (on ? t("follow.onHint", { name }) : t("follow.offHint", { name }))}
      </p>
    </div>
  );
}
