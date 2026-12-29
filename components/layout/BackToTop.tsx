"use client";

import { ArrowUp } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { showsMobileBar } from "@/lib/mobile-bar";

/** Long reading pages only. */
const LONG_PAGES = [/^\/routes(\/|$)/, /^\/blog\/./, /^\/how-it-works/, /^\/trust-safety/, /^\/about/, /^\/pricing/, /^\/business/, /^\/help/, /^\/terms/, /^\/privacy/, /^\/cookies/, /^\/carrier-agreement/, /^\/equality-diversity/];

/**
 * Small "back to top" button, stacked just above the support button (and the
 * mobile bottom bar), after scrolling about 400px. Under the support pop-up.
 */
export function BackToTop() {
  const t = useT();
  const pathname = usePathname() ?? "/";
  const [shown, setShown] = useState(false);
  const enabled = LONG_PAGES.some((r) => r.test(pathname));

  useEffect(() => {
    if (!enabled) return;
    let ticking = false;
    const check = () => {
      ticking = false;
      setShown(window.scrollY > 400);
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(check);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const id = window.setTimeout(check, 0);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(id);
    };
  }, [enabled, pathname]);

  if (!enabled) return null;
  const bottom = showsMobileBar(pathname)
    ? "bottom-[calc(8.75rem+env(safe-area-inset-bottom))] lg:bottom-[5.25rem]"
    : "bottom-[4.75rem] sm:bottom-[5.25rem]";

  return (
    <button
      type="button"
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
      aria-label={t("backToTop")}
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      data-testid="back-to-top"
      className={`hide-with-drawer fixed right-[18px] z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-brand-600 shadow-[0_6px_20px_rgba(15,23,42,0.12)] transition-[opacity,transform] duration-200 ease-out hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 print:hidden sm:right-[26px] ${bottom} ${
        shown ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"
      }`}
    >
      <ArrowUp aria-hidden className="h-5 w-5" strokeWidth={2.25} />
    </button>
  );
}
