"use client";

import { useT } from "@/components/i18n/LanguageProvider";
import { openCookieSettings } from "@/lib/consent";

/** Footer link that reopens the cookie settings at any time. */
export function CookieSettingsLink({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <button type="button" onClick={openCookieSettings} className={className} data-testid="cookie-settings-link">
      {t("cookies.settingsLink")}
    </button>
  );
}
