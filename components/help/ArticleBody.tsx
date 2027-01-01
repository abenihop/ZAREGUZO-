import type { LucideIcon } from "lucide-react";
import { BadgeCheck, CircleHelp, CreditCard, Info, Package, Plane, TriangleAlert, UserCog } from "lucide-react";
import { fillHelp, type HelpBlock, type HelpCategory } from "@/lib/help/articles";

export const HELP_ICONS: Record<HelpCategory, LucideIcon> = {
  start: CircleHelp,
  sending: Package,
  travelling: Plane,
  payments: CreditCard,
  safety: BadgeCheck,
  problems: TriangleAlert,
  account: UserCog,
};

/** Renders an article's paragraphs, lists, numbered steps and notes. */
export function ArticleBody({ blocks, fee }: { blocks: HelpBlock[]; fee: number }) {
  return (
    <div className="space-y-5 text-[17px] leading-relaxed text-ink" data-testid="help-article-body">
      {blocks.map((b, i) => {
        if (typeof b === "string") return <p key={i}>{fillHelp(b, fee)}</p>;
        if ("list" in b)
          return (
            <ul key={i} className="space-y-2 pl-1">
              {b.list.map((li, j) => (
                <li key={j} className="flex gap-3">
                  <span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  <span>{fillHelp(li, fee)}</span>
                </li>
              ))}
            </ul>
          );
        if ("steps" in b)
          return (
            <ol key={i} className="space-y-3">
              {b.steps.map((li, j) => (
                <li key={j} className="flex gap-3">
                  <span aria-hidden className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tint-blue text-sm font-bold text-brand-700">{j + 1}</span>
                  <span className="pt-0.5">{fillHelp(li, fee)}</span>
                </li>
              ))}
            </ol>
          );
        return (
          <p key={i} className="flex gap-3 rounded-card border border-info/20 bg-info-bg p-4 text-base text-ink">
            <Info aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-info" />
            <span>{fillHelp(b.note, fee)}</span>
          </p>
        );
      })}
    </div>
  );
}
