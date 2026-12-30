import Link from "next/link";
import { ChevronRight } from "lucide-react";

export type Crumb = { label: string; href?: string };

/**
 * "Home › Routes › London → Addis Ababa". The last crumb is the current page (black, no link).
 * On phones only the last two crumbs show, and long titles are cut with "…".
 */
export function Breadcrumbs({ items, label, className = "" }: { items: Crumb[]; label: string; className?: string }) {
  const last = items.length - 1;
  return (
    <nav aria-label={label} className={`min-w-0 ${className}`} data-testid="breadcrumbs">
      <ol className="flex min-w-0 items-center gap-1 text-[13px] text-ink-muted sm:text-sm">
        {items.map((c, i) => (
          <li key={i} className={`min-w-0 items-center gap-1 ${i < last - 1 ? "hidden sm:flex" : "flex"} ${i === last ? "flex-1" : "shrink-0"}`}>
            {i > 0 && <ChevronRight aria-hidden className={`h-3.5 w-3.5 shrink-0 text-ink-muted/70 ${i === last - 1 ? "hidden sm:block" : ""}`} />}
            {i === last || !c.href ? (
              <span aria-current={i === last ? "page" : undefined} className={`block ${i === last ? "line-clamp-2 font-medium leading-snug text-ink" : "truncate"}`}>
                {c.label}
              </span>
            ) : (
              <Link href={c.href} className="inline-flex min-h-11 max-w-[14rem] items-center truncate hover:text-brand-600 hover:underline sm:min-h-0">
                {c.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
