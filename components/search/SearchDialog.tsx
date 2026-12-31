"use client";

import { ArrowRight, Loader2, MapPin, Plane, BookOpen, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { cityName } from "@/components/journeys/JourneyCard";
import { SEARCH_EVENT, SEARCH_STATE_EVENT } from "@/lib/search/open";
import type { SearchResults } from "@/lib/search/types";

const CHIPS = ["London", "Manchester", "Washington DC", "New York", "Toronto", "Frankfurt", "Dubai", "Guangzhou", "Bangkok", "Addis Ababa"];

/** Site search in a <dialog>: full-screen sheet on phones, a panel on desktop. Opened by "/" or openSearch(). */
export function SearchDialog() {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);

  // Open on the custom event, and on "/" when the user isn't typing somewhere.
  useEffect(() => {
    const open = () => {
      const d = ref.current;
      if (!d || d.open) return;
      d.showModal();
      window.dispatchEvent(new CustomEvent(SEARCH_STATE_EVENT, { detail: true }));
      input.current?.focus();
      input.current?.select();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      e.preventDefault();
      open();
    };
    window.addEventListener(SEARCH_EVENT, open);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(SEARCH_EVENT, open);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Debounced fetch (250 ms); stale answers are dropped.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: SearchResults | null) => d && setRes(d))
        .catch(() => undefined)
        .finally(() => !ctl.signal.aborted && setLoading(false));
    }, 250);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);

  const term = q.trim();
  const shown = term.length >= 2 ? res : null;
  const total = shown ? shown.routes.length + shown.journeys.length + shown.guides.length : 0;
  const close = () => ref.current?.close();

  const groups = shown
    ? ([
        ["routes", t("search.routes"), MapPin, shown.routes],
        ["journeys", t("search.journeys"), Plane, shown.journeys],
        ["guides", t("search.guides"), BookOpen, shown.guides],
      ] as const)
    : [];

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-label`}
      onClick={(e) => e.target === ref.current && close()}
      onKeyDown={(e) => {
        // Keep Tab inside the dialog rather than moving out to the browser's toolbar.
        if (e.key !== "Tab" || !ref.current) return;
        const f = [...ref.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input")].filter((el) => el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }}
      onClose={() => window.dispatchEvent(new CustomEvent(SEARCH_STATE_EVENT, { detail: false }))}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0 backdrop:bg-ink/40 lg:mx-auto lg:mt-[10vh] lg:h-fit lg:max-h-[75vh] lg:w-[min(40rem,calc(100vw-2rem))] lg:rounded-card lg:border lg:border-line lg:shadow-card-hover"
      data-testid="search-dialog"
    >
      <div className="flex h-full max-h-[inherit] flex-col lg:h-auto lg:max-h-[75vh]">
        <div className="flex items-center gap-2 border-b border-line px-3 py-2 sm:px-4">
          <Search aria-hidden className="h-5 w-5 shrink-0 text-ink-muted" />
          <label htmlFor={`${id}-q`} id={`${id}-label`} className="sr-only">
            {t("nav.search")}
          </label>
          <input
            ref={input}
            id={`${id}-q`}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              // In a search box Escape would only clear the text; close the dialog instead.
              if (e.key === "Escape") {
                e.preventDefault();
                close();
              }
            }}
            placeholder={t("nav.searchPlaceholder")}
            autoComplete="off"
            enterKeyHint="search"
            className="search-input min-h-12 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-ink-muted/70 focus:outline-none"
          />
          {loading && <Loader2 aria-hidden className="h-5 w-5 shrink-0 animate-spin text-ink-muted" />}
          <button type="button" onClick={close} aria-label={t("supportWidget.close")} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink">
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-4" aria-live="polite">
          {term.length < 2 ? (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{t("search.popular")}</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {CHIPS.map((c) => (
                  <li key={c}>
                    <button type="button" onClick={() => setQ(c)} className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:border-brand-500 hover:text-brand-600">
                      {cityName(t, c)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : !shown ? null : total === 0 ? (
            <div className="py-6 text-center" data-testid="search-empty">
              <p className="text-ink-muted">{t("search.empty", { query: term })}</p>
              <Link href="/routes#request" onClick={close} className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline" data-testid="search-request-city">
                {t("cityRequest.notListed")}
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {groups.map(([key, title, Icon, hits]) =>
                hits.length ? (
                  <section key={key} aria-label={title} data-group={key}>
                    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-ink-muted">
                      <Icon aria-hidden className="h-4 w-4" /> {title}
                    </h3>
                    <ul className="mt-2 divide-y divide-line rounded-card border border-line">
                      {hits.map((h) => (
                        <li key={h.href}>
                          <Link href={h.href} onClick={close} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface focus-visible:bg-surface">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold">{h.title}</span>
                              <span className="block truncate text-sm text-ink-muted">{h.subtitle}</span>
                            </span>
                            <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-ink-muted" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null,
              )}
            </div>
          )}
        </div>
        <p className="hidden border-t border-line px-4 py-2 text-xs text-ink-muted lg:block">{t("search.hint")}</p>
      </div>
    </dialog>
  );
}
