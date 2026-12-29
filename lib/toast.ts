import type { MessageKey } from "@/lib/i18n/translate";

/** Shows a short message (top-right on desktop, top-centre on phones) that disappears after 2.5 s. */
export type ToastTone = "success" | "info" | "error";
export const TOAST_EVENT = "zg:toast";
export type ToastDetail = { key: MessageKey; tone: ToastTone };

export function toast(key: MessageKey, tone: ToastTone = "success") {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail: { key, tone } }));
}
export const toastError = () => toast("toast.error", "error");
