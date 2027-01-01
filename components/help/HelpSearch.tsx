"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ChevronRight, LifeBuoy, Search, SearchX, X } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { searchHelpIndex, type HelpIndexItem } from "@/lib/help/search";

type Ctx = { query: string; setQuery: (q: string) => void; results: HelpIndexItem[] };
const SearchCtx = createContext<Ctx | null>(null);

/** Shares one search box between the page header and the results below it. */
export function HelpSearchProvider({ index, initialQuery, children }: { index: HelpIndexItem[]; initialQuery: string; children: React.ReactNode }) {
  const [query, setQuery] = useState(initialQuery);
  const results = useMemo(() => searchHelpIndex(index, query), [index, query]);

  // Keep ?q= in the address so a search can be shared or bookmarked, without reloading the page.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const url = new URL(window.location.href);
      const q = query.trim();
      if ((url.searchParams.get("q") ?? "") === q) return;
      if (q) url.searchParams.set("q", q);
      else url.searchParams.delete("q");
      window.history.replaceState(window.history.state, "", url);
    }, 300);
    return () => window.clearTimeout(id);
  }, [query]);

  return <SearchCtx.Provider value={{ query, setQuery, results }}>{children}</SearchCtx.Provider>;
}

function useHelpSearch() {
  const ctx = useContext(SearchCtx);
  if (!ctx) throw new Error("HelpSearchProvider missing");
  return ctx;
}

/** The big search box. Works as a plain form (GET /help?q=…) before the page's script loads. */
export function HelpSearchBox() {
  const t = useT();
  const { query, setQuery } = useHelpSearch();
  return (
    <form action="/help" method="get" role="search" className="mt-6 max-w-2xl" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor="help-q" className="sr-only">{t("helpCentre.searchLabel")}</label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" />
        <input
          id="help-q"
          name="q"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value.slice(0, 80))}
          placeholder={t("helpCentre.searchPlaceholder")}
          className="field-input h-14 rounded-full bg-white pl-12 pr-14 text-base shadow-card"
          data-testid="help-search"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              document.getElementById("help-q")?.focus();
            }}
            aria-label={t("helpCentre.clear")}
            className="absolute right-1.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        )}
      </div>
      <noscript>
        <button type="submit" className="btn-primary mt-3">{t("helpCentre.search")}</button>
      </noscript>
    </form>
  );
}

/** Search results while there's a query; otherwise the topic lists (children). */
export function HelpSearchResults({ children }: { children: React.ReactNode }) {
  const t = useT();
  const { query, setQuery, results } = useHelpSearch();
  const q = query.trim();
  if (q.length < 2) return <>{children}</>;

  return (
    <section className="container-page py-12 lg:py-16" aria-live="polite" data-testid="help-results">
      {results.length > 0 ? (
        <>
          <h2 className="h2-section">{t("helpCentre.results", { n: results.length })}</h2>
          <ul className="mt-6 grid gap-4 lg:grid-cols-2 lg:gap-6">
            {results.map((a) => (
              <li key={a.slug}>
                <ArticleLink item={a} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="card mx-auto max-w-xl p-6 text-center sm:p-8" data-testid="help-no-results">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-tint-blue text-brand-600">
            <SearchX aria-hidden className="h-6 w-6" strokeWidth={1.75} />
          </span>
          <h2 className="h3-card mt-4 break-words">{t("helpCentre.noResults", { query: q })}</h2>
          <p className="mt-2 text-ink-muted">{t("helpCentre.noResultsBody")}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/dashboard/support" className="btn-primary">
              <LifeBuoy aria-hidden className="h-4 w-4" /> {t("helpCentre.contactCta")}
            </Link>
            <button type="button" onClick={() => setQuery("")} className="btn-secondary">{t("helpCentre.clear")}</button>
          </div>
        </div>
      )}
    </section>
  );
}

export function ArticleLink({ item, newTab = false }: { item: Pick<HelpIndexItem, "slug" | "title" | "summary">; newTab?: boolean }) {
  return (
    <Link
      href={`/help/${item.slug}`}
      target={newTab ? "_blank" : undefined}
      className="card card-hover group flex h-full items-start gap-3 p-4 sm:p-5"
      data-testid="help-article-link"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-ink group-hover:text-brand-600">{item.title}</span>
        <span className="mt-1 block text-sm text-ink-muted">{item.summary}</span>
      </span>
      <ChevronRight aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted group-hover:text-brand-600" />
    </Link>
  );
}
