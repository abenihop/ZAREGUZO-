"use client";

import { useLanguage } from "./LanguageProvider";
import { locales, localeLabels } from "@/lib/i18n/config";

/**
 * "English / አማርኛ" switch. Both options are always visible; the active one is bold.
 * `className` must include the display utility (e.g. "inline-flex" or "hidden sm:inline-flex").
 * `compact` renders one button that switches to the other language, for narrow navbars.
 */
export function LanguageToggle({
  className = "inline-flex",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { locale, setLocale, isSwitching, t } = useLanguage();

  if (compact) {
    const other = locales.find((l) => l !== locale) ?? locales[0];
    return (
      <button
        type="button"
        lang={other}
        onClick={() => setLocale(other)}
        disabled={isSwitching}
        aria-label={`${t("language.toggleLabel")}: ${localeLabels[other]}`}
        className={`min-h-11 items-center rounded-md border border-line px-2.5 text-sm font-semibold hover:border-brand-500 hover:text-brand-600 ${
          other === "am" ? "font-ethiopic" : ""
        } ${isSwitching ? "opacity-60" : ""} ${className}`}
      >
        {localeLabels[other]}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={t("language.toggleLabel")}
      className={`min-h-11 items-center gap-1 text-sm ${isSwitching ? "opacity-60" : ""} ${className}`}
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
