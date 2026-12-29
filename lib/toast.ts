import type { MessageKey } from "@/lib/i18n/translate";

/** Shows a short message (top-right on desktop, top-centre on phones) that disappears after 2.5 s. */
export type ToastTone = "success" | "info" | "error";
export const TOAST_EVENT = "zg:toast";
export type ToastDetail = { key: MessageKey; tone: ToastTone };

// Toasts raised before the Toaster has mounted (e.g. on first page load) wait here.
const early: ToastDetail[] = [];
let ready = false;

export function toast(key: MessageKey, tone: ToastTone = "success") {
  if (typeof window === "undefined") return;
  if (!ready) early.push({ key, tone });
  else window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail: { key, tone } }));
}

/** Called by the Toaster once it listens; replays anything raised earlier. */
export function toasterReady() {
  ready = true;
  early.splice(0).forEach((d) => window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail: d })));
  return () => {
    ready = false;
  };
}
export const toastError = () => toast("toast.error", "error");
