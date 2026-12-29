"use client";

import { Mail, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { TelegramIcon, WhatsAppIcon } from "@/components/share/BrandIcons";
import { SITE } from "@/lib/site";
import { showsMobileBar } from "@/lib/mobile-bar";

// Digits only (e.g. 447700000000) and a bare username. Missing: those buttons are hidden.
const WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
const TELEGRAM = (process.env.NEXT_PUBLIC_TELEGRAM_USERNAME ?? "").replace(/^@/, "").trim();

// Not on the admin and hub screens, the parcel label, or booking pages (they have
// their own chat box and "Get help with this booking").
const HIDDEN = [/^\/admin/, /^\/hub/, /^\/dashboard\/matches\//];

/** Floating help button, bottom right, with WhatsApp, Telegram and email. */
export function SupportWidget() {
  const t = useT();
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();

  // Close when the page changes.
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  if (HIDDEN.some((r) => r.test(pathname))) return null;

  const hello = encodeURIComponent("Hello Zareguzo support");
  const row = "flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-bold";

  return (
    <div ref={box} className={`hide-with-drawer fixed right-4 z-40 print:hidden sm:right-6 lg:bottom-6 ${showsMobileBar(pathname) ? "bottom-[calc(5rem+env(safe-area-inset-bottom))]" : "bottom-4 sm:bottom-6"}`} data-testid="support-widget">
      {open && (
        <div
          id={id}
          role="dialog"
          aria-labelledby={`${id}-title`}
          className="absolute bottom-16 right-0 w-[min(20rem,calc(100vw-2rem))] rounded-card border border-line bg-white p-4 shadow-card-hover"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("supportWidget.close")}
            className="absolute right-1 top-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
          <p id={`${id}-title`} className="pr-10 text-base font-extrabold">
            {t("supportWidget.title")}
          </p>
          <p className="mt-1 text-sm text-ink-muted">{WHATSAPP || TELEGRAM ? t("supportWidget.subtitle") : t("supportWidget.subtitleEmail")}</p>
          <div className="mt-4 space-y-2">
            {WHATSAPP && (
              <a href={`https://wa.me/${WHATSAPP}?text=${hello}`} target="_blank" rel="noopener noreferrer" className={`${row} bg-[#25D366] text-[#05301a] hover:bg-[#1fbe5b]`}>
                <WhatsAppIcon /> {t("supportWidget.whatsapp")}
              </a>
            )}
            {TELEGRAM && (
              <a href={`https://t.me/${TELEGRAM}`} target="_blank" rel="noopener noreferrer" className={`${row} bg-[#229ED9] text-white hover:bg-[#1c8cc2]`}>
                <TelegramIcon /> {t("supportWidget.telegram")}
              </a>
            )}
            <a href={`mailto:${SITE.email}`} className={`${row} border border-line text-ink hover:bg-surface`}>
              <Mail aria-hidden className="h-4 w-4" /> {t("supportWidget.email")}
            </a>
            <Link href="/help" className="flex min-h-11 items-center justify-center text-sm font-semibold text-brand-600 hover:underline">
              {t("supportWidget.help")}
            </Link>
          </div>
        </div>
      )}
      <button
        ref={toggle}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={t("supportWidget.open")}
        className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_6px_20px_rgba(0,0,0,0.18)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      >
        {open ? <X aria-hidden className="h-6 w-6" /> : <WhatsAppIcon className="h-7 w-7" />}
      </button>
    </div>
  );
}
