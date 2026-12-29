"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { TOAST_EVENT, toasterReady, type ToastDetail } from "@/lib/toast";

type Item = ToastDetail & { id: number };
const ICON = { success: [CheckCircle2, "text-success"], info: [Info, "text-brand-600"], error: [AlertCircle, "text-danger"] } as const;

/** Mounted once in the site layout; toast() from lib/toast adds messages. */
export function Toaster() {
  const t = useT();
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    let n = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const onToast = (e: Event) => {
      const id = ++n;
      const d = (e as CustomEvent<ToastDetail>).detail;
      // One copy of the same message at a time, at most three on screen.
      setItems((xs) => [...xs.filter((x) => x.key !== d.key), { ...d, id }].slice(-3));
      const timer = setTimeout(() => {
        setItems((xs) => xs.filter((x) => x.id !== id));
        timers.delete(timer);
      }, d.tone === "error" ? 4000 : 2500);
      timers.add(timer);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    const unready = toasterReady();
    return () => {
      unready();
      window.removeEventListener(TOAST_EVENT, onToast);
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[4.5rem] z-[60] flex flex-col items-center gap-2 px-4 print:hidden sm:inset-x-auto sm:right-6 sm:top-20 sm:items-end sm:px-0">
      {items.map((it) => {
        const [Icon, color] = ICON[it.tone];
        return (
          <div key={it.id} role={it.tone === "error" ? "alert" : "status"} data-testid="toast" data-tone={it.tone} className="toast-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-card border border-line bg-white px-4 py-3 shadow-card-hover">
            <Icon aria-hidden className={`h-5 w-5 shrink-0 ${color}`} />
            <p className="min-w-0 flex-1 text-sm font-semibold text-ink">{t(it.key)}</p>
            <button type="button" onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))} aria-label={t("supportWidget.close")} className="-mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface">
              <X aria-hidden className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
