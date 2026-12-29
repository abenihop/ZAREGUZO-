"use client";

import { Package, Plane, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n/LanguageProvider";
import { showsMobileBar } from "@/lib/mobile-bar";
import { openSearch } from "@/lib/search/open";

const item = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold";

/** Fixed Send · Travel · Search bar on phones and tablets (< lg), on public pages only. */
export function MobileActionBar() {
  const t = useT();
  const pathname = usePathname() ?? "/";
  if (!showsMobileBar(pathname)) return null;
  const searching = pathname.startsWith("/live-journeys");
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
          <Link href="/?tab=send#post" className={`${item} rounded-xl bg-brand-600 text-white`}>
            <Package aria-hidden className="h-5 w-5" strokeWidth={2} />
            {t("mobileBar.send")}
          </Link>
          <Link href="/?tab=travel#post" className={`${item} text-ink-muted hover:text-brand-600`}>
            <Plane aria-hidden className="h-5 w-5" strokeWidth={2} />
            {t("mobileBar.travel")}
          </Link>
          <button type="button" onClick={openSearch} className={`${item} ${searching ? "text-brand-600" : "text-ink-muted"} hover:text-brand-600`}>
            <Search aria-hidden className="h-5 w-5" strokeWidth={2} />
            {t("mobileBar.search")}
          </button>
        </div>
      </nav>
    </>
  );
}
