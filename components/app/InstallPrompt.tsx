"use client";

import { useEffect, useState } from "react";
import { useConsent } from "@/lib/consent";
import { usePathname } from "next/navigation";
import { Share, X } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const KEY = "zg-install-dismissed";
const QUIET_DAYS = 30;
const DELAY_MS = 8000;

const dismissedRecently = () => {
  try {
    const at = Number(localStorage.getItem(KEY) ?? 0);
    return Date.now() - at < QUIET_DAYS * 864e5;
  } catch {
    return false;
  }
};
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isPhone = () => window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 1024;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/**
 * Registers the service worker and, on phones, offers to install Zareguzo to
 * the home screen: the browser's install prompt on Android, a short
 * "Share → Add to Home Screen" tip on iPhone. "Not now" hides it for 30 days.
 */
export function InstallPrompt() {
  const t = useT();
  const pathname = usePathname();
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  // Wait until the cookie banner has been answered, so the two never stack.
  const consentDecided = Boolean(useConsent());

  useEffect(() => {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (isStandalone() || !isPhone() || dismissedRecently()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallEvent);
      timer = setTimeout(() => setMode("android"), DELAY_MS);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (isIos()) timer = setTimeout(() => setMode("ios"), DELAY_MS);
    const onInstalled = () => setMode(null);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const showing = Boolean(mode && consentDecided && !pathname.startsWith("/admin") && !pathname.startsWith("/hub"));
  // While this card sits at the bottom of the screen, the back-to-top button steps aside (globals.css).
  useEffect(() => {
    if (!showing) return;
    document.documentElement.dataset.installOpen = "";
    return () => void delete document.documentElement.dataset.installOpen;
  }, [showing]);
  if (!mode || !consentDecided || pathname.startsWith("/admin") || pathname.startsWith("/hub")) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, String(Date.now()));
    } catch {}
    setMode(null);
  };
  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") setMode(null);
    else dismiss();
  };

  return (
    <div role="dialog" aria-labelledby="install-title" className="fixed inset-x-3 z-50 mx-auto max-w-md print:hidden" style={{ bottom: "calc(12px + env(safe-area-inset-bottom))" }}>
      <div className="flex gap-3 rounded-card border border-line bg-white p-4 shadow-xl">
        <svg viewBox="0 0 32 32" aria-hidden className="h-12 w-12 shrink-0">
          <rect width="32" height="32" rx="9" fill="#2563EB" />
          <path d="M7 23c4-1 6-4 9-8s6-6 9-7" fill="none" stroke="#BFDBFE" strokeWidth="2" strokeDasharray="2 3" strokeLinecap="round" />
          <path d="M24.6 6.4a1.3 1.3 0 0 1 1.8 1.8l-3.3 3.3 1.3 7.2-1.6 1.6-3-5.6-3 3 .3 2.2-1.2 1.2-1.4-2.7-2.7-1.4 1.2-1.2 2.2.3 3-3-5.6-3 1.6-1.6 7.2 1.3z" fill="#fff" />
        </svg>
        <div className="min-w-0 flex-1">
          <p id="install-title" className="font-extrabold">{t("install.title")}</p>
          {mode === "android" ? (
            <p className="mt-1 text-sm text-ink-muted">{t("install.body")}</p>
          ) : (
            <p className="mt-1 text-sm text-ink-muted">
              {t("install.iosBefore")} <Share aria-label={t("install.share")} className="inline h-4 w-4 align-text-bottom text-brand-600" /> {t("install.iosAfter")}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {mode === "android" && (
              <button type="button" onClick={install} className="btn-primary min-h-11 px-5 text-sm">
                {t("install.button")}
              </button>
            )}
            <button type="button" onClick={dismiss} className="btn-secondary min-h-11 px-4 text-sm">
              {mode === "android" ? t("install.later") : t("install.gotIt")}
            </button>
          </div>
        </div>
        <button type="button" onClick={dismiss} aria-label={t("install.close")} className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface">
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
