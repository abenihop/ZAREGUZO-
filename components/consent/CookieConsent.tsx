"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Cookie, X } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { onOpenCookieSettings, saveConsent, useConsent } from "@/lib/consent";
import { showsMobileBar } from "@/lib/mobile-bar";
import { toast } from "@/lib/toast";

/**
 * Cookie banner (first visit) and the "Manage settings" window (also opened
 * from the footer's "Cookie settings" link). Accept and decline are equal
 * buttons; analytics stays off until accepted. Not on the admin screens.
 */
export function CookieConsent() {
  const t = useT();
  const pathname = usePathname() ?? "/";
  const consent = useConsent();
  const [manage, setManage] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(
    () =>
      onOpenCookieSettings(() => {
        setAnalytics(Boolean(consent?.analytics));
        setManage(true);
      }),
    [consent],
  );

  const choose = (on: boolean) => {
    saveConsent(on);
    setManage(false);
    toast("toast.saved");
  };
  const openManage = () => {
    setAnalytics(Boolean(consent?.analytics));
    setManage(true);
  };

  if (pathname.startsWith("/admin")) return null;
  const showBanner = consent === null && !manage;
  const aboveBar = showsMobileBar(pathname);

  return (
    <>
      {showBanner && (
        <section
          aria-labelledby="cookie-title"
          data-testid="cookie-banner"
          className={`hide-with-drawer fixed inset-x-3 z-50 mx-auto max-w-md rounded-card border border-line bg-white p-4 shadow-card-hover print:hidden sm:inset-x-auto sm:left-6 sm:mx-0 sm:p-5 lg:bottom-6 ${
            aboveBar ? "bottom-[calc(9.25rem+env(safe-area-inset-bottom))]" : "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] sm:bottom-6"
          }`}
        >
          <h2 id="cookie-title" className="flex items-center gap-2 text-base font-bold">
            <Cookie aria-hidden className="h-5 w-5 text-brand-500" strokeWidth={1.75} />
            {t("cookies.title")}
          </h2>
          <p className="mt-2 max-h-[30vh] overflow-y-auto text-sm leading-relaxed text-ink-muted">{t("cookies.text")}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => choose(true)} className="btn-primary px-3 text-sm" data-testid="cookie-accept">
              {t("cookies.accept")}
            </button>
            <button type="button" onClick={() => choose(false)} className="btn-secondary px-3 text-sm" data-testid="cookie-decline">
              {t("cookies.decline")}
            </button>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 text-sm">
            <button type="button" onClick={openManage} className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline" data-testid="cookie-manage">
              {t("cookies.manage")}
            </button>
            <Link href="/cookies" className="inline-flex min-h-11 items-center text-ink-muted underline-offset-4 hover:text-brand-600 hover:underline">
              {t("cookies.readPolicy")}
            </Link>
          </div>
        </section>
      )}
      {manage && <ManageDialog analytics={analytics} setAnalytics={setAnalytics} onSave={() => choose(analytics)} onClose={() => setManage(false)} />}
    </>
  );
}

function ManageDialog({
  analytics,
  setAnalytics,
  onSave,
  onClose,
}: {
  analytics: boolean;
  setAnalytics: (v: boolean) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key === "Tab" && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>("button, a[href], input")].filter((el) => !el.hasAttribute("disabled"));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (back && document.contains(back)) back.focus();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-3 print:hidden sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-settings-title"
        data-testid="cookie-dialog"
        className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-card border border-line bg-white p-5 shadow-card-hover sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="cookie-settings-title" className="text-xl font-extrabold">
            {t("cookies.manageTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("cookies.close")}
            className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>

        <ul className="mt-4 space-y-3">
          <li className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold">{t("cookies.essentialLabel")}</p>
              <span className="badge-success shrink-0">{t("cookies.alwaysOn")}</span>
            </div>
            <p className="mt-1 text-sm text-ink-muted">{t("cookies.essentialDesc")}</p>
          </li>
          <li className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <p id="cookie-analytics-label" className="font-bold">
                {t("cookies.analyticsLabel")}
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={analytics}
                aria-labelledby="cookie-analytics-label"
                data-autofocus
                data-testid="cookie-analytics-switch"
                onClick={() => setAnalytics(!analytics)}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full"
              >
                <span
                  className={`relative inline-flex h-7 w-12 rounded-full transition-colors motion-reduce:transition-none ${analytics ? "bg-brand-500" : "bg-ink-muted/40"}`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${analytics ? "translate-x-6" : "translate-x-1"}`}
                  />
                </span>
                <span className="ml-2 min-w-8 text-left text-sm font-semibold">{analytics ? t("cookies.on") : t("cookies.off")}</span>
              </button>
            </div>
            <p className="mt-1 text-sm text-ink-muted">{t("cookies.analyticsDesc")}</p>
          </li>
        </ul>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/cookies" onClick={onClose} className="inline-flex min-h-11 items-center text-sm text-ink-muted underline-offset-4 hover:text-brand-600 hover:underline">
            {t("cookies.readPolicy")}
          </Link>
          <button type="button" onClick={onSave} className="btn-primary w-full sm:w-auto" data-testid="cookie-save">
            {t("cookies.save")}
          </button>
        </div>
      </div>
    </div>
  );
}
