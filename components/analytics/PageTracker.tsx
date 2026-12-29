"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useConsent } from "@/lib/consent";

/**
 * Counts page views without cookies, and only once the visitor has allowed
 * analytics in the cookie banner. Respects Do Not Track and Global Privacy
 * Control. The page open when analytics is accepted is counted then.
 */
export function PageTracker() {
  const pathname = usePathname();
  const first = useRef(true);
  const allowed = useConsent()?.analytics === true;

  useEffect(() => {
    if (!allowed) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
    const body = JSON.stringify({ p: pathname, r: first.current ? document.referrer : "" });
    first.current = false;
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/a", new Blob([body], { type: "text/plain" })))) {
      fetch("/api/a", { method: "POST", body, keepalive: true }).catch(() => undefined);
    }
  }, [pathname, allowed]);

  return null;
}
