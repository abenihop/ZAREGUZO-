"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Counts page views without cookies or local storage. Respects the browser's
 * Do Not Track and Global Privacy Control settings.
 */
export function PageTracker() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
    const body = JSON.stringify({ p: pathname, r: first.current ? document.referrer : "" });
    first.current = false;
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/a", new Blob([body], { type: "text/plain" })))) {
      fetch("/api/a", { method: "POST", body, keepalive: true }).catch(() => undefined);
    }
  }, [pathname]);

  return null;
}
