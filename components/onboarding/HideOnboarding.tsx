"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";

/** Remembers "Hide" for a year on this browser (cookie read by the dashboard). */
export function HideOnboarding({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        document.cookie = `zg_onboarding_hidden=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
        document.querySelector('[data-testid="onboarding"]')?.remove();
        router.refresh();
      }}
      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-ink-muted hover:bg-white hover:text-ink"
    >
      {label} <X aria-hidden className="h-4 w-4" />
    </button>
  );
}
