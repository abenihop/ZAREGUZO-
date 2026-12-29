import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { IconBox } from "@/components/ui/IconBox";

/** Centred "nothing here yet" block: icon, title, one line of guidance and an optional button. */
export function EmptyState({
  icon,
  title,
  body,
  cta,
  secondary,
  className = "",
  compact = false,
  children,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  cta?: { href: string; label: string };
  secondary?: { href: string; label: string };
  className?: string;
  compact?: boolean;
  /** Extra content between the guidance and the buttons (e.g. suggestion chips). */
  children?: ReactNode;
}) {
  return (
    <div data-testid="empty-state" className={`rounded-card border border-dashed border-line bg-surface text-center ${compact ? "px-5 py-8" : "px-6 py-12"} ${className}`}>
      <IconBox icon={icon} size={compact ? "lg" : "xl"} tone="white" className="mx-auto" />
      <h3 className={`mt-3 font-extrabold text-ink ${compact ? "text-lg" : "text-xl"}`}>{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-ink-muted">{body}</p>
      {children}
      {(cta || secondary) && (
        <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          {cta && <Link href={cta.href} className="btn-primary w-full sm:w-auto">{cta.label}</Link>}
          {secondary && <Link href={secondary.href} className="btn-secondary w-full sm:w-auto">{secondary.label}</Link>}
        </div>
      )}
    </div>
  );
}
