"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";

// The Zareguzo pages visited in this tab, newest last. In-site links switch pages without a
// reload, so document.referrer alone can't tell whether there is a Zareguzo page to go back to.
// Returning to the page before the current one counts as going back and drops the newest entry.
const trail: string[] = [];

/** Mounted once in the site layout: keeps the trail of visited pages. */
export function NavHistory() {
  const pathname = usePathname();
  useEffect(() => {
    if (trail.at(-1) === pathname) return;
    if (trail.at(-2) === pathname) trail.pop();
    else trail.push(pathname);
  }, [pathname]);
  return null;
}

/**
 * "← Back": goes back in history when the visitor came from another Zareguzo page,
 * otherwise (opened from an email, a new tab, or no JavaScript) to the parent page.
 */
export function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const router = useRouter();
  return (
    <Link
      href={fallback}
      data-testid="back-button"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        let fromSite = trail.length > 1;
        if (!fromSite) {
          try {
            fromSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin && window.history.length > 1;
          } catch {}
        }
        if (fromSite) {
          e.preventDefault();
          router.back();
        }
      }}
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink transition-colors hover:border-brand-500 hover:text-brand-600"
    >
      <ArrowLeft aria-hidden className="h-4 w-4" /> {label}
    </Link>
  );
}
