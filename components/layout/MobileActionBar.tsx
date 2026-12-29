"use client";

import { Package, Plane, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { showsMobileBar } from "@/lib/mobile-bar";
import { openSearch, SEARCH_STATE_EVENT } from "@/lib/search/open";

const item = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold transition-colors";
const on = "bg-brand-600 text-white";
const off = "text-ink-muted hover:text-brand-600";

/** Fixed Send · Travel · Search bar on phones and tablets (< lg), on public pages only. */
export function MobileActionBar() {
  const t = useT();
  const pathname = usePathname() ?? "/";
  const tab = useSearchParams().get("tab");
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const onState = (e: Event) => setSearchOpen(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener(SEARCH_STATE_EVENT, onState);
    return () => window.removeEventListener(SEARCH_STATE_EVENT, onState);
  }, []);
  if (!showsMobileBar(pathname)) return null;
  // The blue highlight follows what the member chose.
  const active = searchOpen || pathname.startsWith("/live-journeys") ? "search" : pathname === "/" && tab === "travel" ? "travel" : "send";
  return (
    <>
      {/* Keeps the footer clear of the bar. */}
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))] lg:hidden print:hidden" />
      <nav
        aria-label={t("mobileBar.label")}
        data-testid="mobile-bar"
        className="hide-with-drawer fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] lg:hidden print:hidden"
      >
        <div className="mx-auto flex max-w-lg items-stretch gap-1 px-2 py-1">
          <Link href="/?tab=send#post" aria-current={active === "send" ? "true" : undefined} className={`${item} ${active === "send" ? on : off}`}>
            <Package aria-hidden className="h-5 w-5" strokeWidth={2} />
            {t("mobileBar.send")}
          </Link>
          <Link href="/?tab=travel#post" aria-current={active === "travel" ? "true" : undefined} className={`${item} ${active === "travel" ? on : off}`}>
            <Plane aria-hidden className="h-5 w-5" strokeWidth={2} />
            {t("mobileBar.travel")}
          </Link>
          <button type="button" onClick={openSearch} aria-pressed={active === "search"} className={`${item} ${active === "search" ? on : off}`}>
            <Search aria-hidden className="h-5 w-5" strokeWidth={2} />
            {t("mobileBar.search")}
          </button>
        </div>
      </nav>
    </>
  );
}
