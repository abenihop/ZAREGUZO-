"use client";

import { Menu, Share, SquarePlus, Smartphone } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";

/**
 * Numbered "Add to Home Screen" steps for iPhone Safari. Only Safari can
 * do this (a website can't), so these are instructions, with grey
 * pictures of Safari's buttons that don't look tappable.
 */
export function IosInstallSteps({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const t = useT();
  const steps = [
    { Icon: Menu, text: t("iosSteps.one") },
    { Icon: Share, text: t("iosSteps.two") },
    { Icon: SquarePlus, text: t("iosSteps.three") },
    { Icon: Smartphone, text: t("iosSteps.four") },
  ];
  if (compact) {
    const chip = "inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-line/70 px-1.5 py-0.5 font-semibold text-ink";
    return (
      <div className={`text-[13px] leading-relaxed text-ink-muted ${className}`} data-testid="ios-steps">
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <span className={chip}><Menu aria-label="☰" className="h-3.5 w-3.5" /></span>
          <span aria-hidden>→</span>
          <span className={chip}><Share aria-hidden className="h-3.5 w-3.5" /> Share</span>
          <span aria-hidden>→</span>
          <span className={chip}><SquarePlus aria-hidden className="h-3.5 w-3.5" /> Add to Home Screen</span>
        </p>
        <p className="mt-1">{t("iosSteps.short")}</p>
      </div>
    );
  }
  return (
    <div className={className} data-testid="ios-steps">
      <ol className="space-y-2">
        {steps.map(({ Icon, text }, i) => (
          <li key={i} className="flex items-start gap-2.5 text-sm text-ink">
            <span aria-hidden className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{i + 1}</span>
            <span className="min-w-0 flex-1">{text}</span>
            <span aria-hidden className="pointer-events-none inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-line/70 text-ink-muted">
              <Icon className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-ink-muted">{t("iosSteps.note")}</p>
    </div>
  );
}
