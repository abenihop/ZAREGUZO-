import type { LucideIcon } from "lucide-react";

const TONES = {
  blue: "bg-tint-blue text-brand-500",
  green: "bg-success-bg text-success",
  neutral: "bg-surface text-brand-500 ring-1 ring-line",
  white: "bg-white text-brand-500",
} as const;

/** A Lucide line icon in a soft rounded square: 40px (36px on phones) for
 * cards, 44px for step cards, larger for status pages. */
export function IconBox({ icon: Icon, size = "md", tone = "blue", className = "" }: { icon: LucideIcon; size?: "md" | "lg" | "xl"; tone?: keyof typeof TONES; className?: string }) {
  const box = { md: "h-9 w-9 sm:h-10 sm:w-10", lg: "h-10 w-10 sm:h-11 sm:w-11", xl: "h-16 w-16" }[size];
  const ico = { md: "h-5 w-5", lg: "h-[22px] w-[22px]", xl: "h-8 w-8" }[size];
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-[10px] ${box} ${TONES[tone]} ${className}`}>
      <Icon className={ico} strokeWidth={1.75} />
    </span>
  );
}
