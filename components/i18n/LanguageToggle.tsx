"use client";

import { useLanguage } from "./LanguageProvider";
import { locales, localeLabels } from "@/lib/i18n/config";

/** "English / አማርኛ" switch. Both options are always visible; the active one is bold. */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, setLocale, isSwitching, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t("language.toggleLabel")}
      className={`inline-flex min-h-11 items-center gap-1 text-sm ${isSwitching ? "opacity-60" : ""} ${className}`}
    >
      {locales.map((l, i) => (
        <span key={l} className="inline-flex items-center">
          {i > 0 && <span aria-hidden className="px-1 text-ink-muted">/</span>}
          <button
            type="button"
            lang={l}
            onClick={() => setLocale(l)}
            aria-pressed={locale === l}
            disabled={isSwitching}
            className={`min-h-11 rounded-md px-2 transition-colors hover:text-brand-600 focus-visible:outline-2 focus-visible:outline-brand-500 ${
              locale === l ? "font-bold text-ink" : "text-ink-muted"
            } ${l === "am" ? "font-ethiopic" : ""}`}
          >
            {localeLabels[l]}
          </button>
        </span>
      ))}
    </div>
  );
}
