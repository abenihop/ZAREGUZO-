"use client";

import { useSyncExternalStore } from "react";

/** The visitor's cookie choice, kept in this browser only. */
export type Consent = { essential: true; analytics: boolean; timestamp: string };

export const CONSENT_KEY = "zareguzo_cookie_consent";
const CHANGED = "zg-consent-change";
const OPEN = "zg-cookie-settings";

export function readConsent(): Consent | null {
  try {
    const v = JSON.parse(localStorage.getItem(CONSENT_KEY) ?? "null");
    return v && typeof v.analytics === "boolean" ? { essential: true, analytics: v.analytics, timestamp: String(v.timestamp ?? "") } : null;
  } catch {
    return null;
  }
}

export function saveConsent(analytics: boolean) {
  const c: Consent = { essential: true, analytics, timestamp: new Date().toISOString() };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(c));
  } catch {
    // private mode: the choice lasts for this page only
  }
  cache = c;
  window.dispatchEvent(new Event(CHANGED));
}

/** Opens the "Manage settings" window (footer "Cookie settings" link). */
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN));
export const onOpenCookieSettings = (fn: () => void) => {
  window.addEventListener(OPEN, fn);
  return () => window.removeEventListener(OPEN, fn);
};

let cache: Consent | null | undefined;
const subscribe = (fn: () => void) => {
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONSENT_KEY) {
      cache = readConsent();
      fn();
    }
  };
  window.addEventListener(CHANGED, fn);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener("storage", onStorage);
  };
};
const snapshot = () => (cache === undefined ? (cache = readConsent()) : cache);

/**
 * The saved choice. `undefined` while rendering on the server (unknown),
 * `null` once we know no choice has been made yet.
 */
export function useConsent(): Consent | null | undefined {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}
