import { SITE } from "@/lib/site";

const ICONS: Record<keyof typeof SITE.social, { label: string; path: string }> = {
  instagram: {
    label: "Instagram",
    path: "M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1.1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 4.7a5.1 5.1 0 1 0 0 10.2 5.1 5.1 0 0 0 0-10.2zm0 8.4a3.3 3.3 0 1 1 0-6.6 3.3 3.3 0 0 1 0 6.6zm5.3-9.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z",
  },
  tiktok: {
    label: "TikTok",
    path: "M16.6 3c.4 2.2 1.8 3.7 4 3.9v3.2c-1.5.1-2.8-.4-4-1.2v5.9c0 3.6-2.6 6.2-6.1 6.2A6.1 6.1 0 0 1 4.4 15c0-3.5 2.9-6.2 6.6-5.9v3.3c-1.8-.3-3.3.9-3.3 2.6 0 1.5 1.2 2.7 2.8 2.7 1.7 0 2.8-1.1 2.8-3.1V3h3.3z",
  },
  facebook: {
    label: "Facebook",
    path: "M13.5 21v-7.7h2.6l.4-3h-3V8.4c0-.9.3-1.5 1.5-1.5h1.6V4.2c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z",
  },
  x: {
    label: "X",
    path: "M17.8 3h3l-6.6 7.6L22 21h-6.1l-4.8-6.2L5.6 21h-3l7.1-8.1L2.2 3h6.2l4.3 5.7L17.8 3zm-1 16.2h1.7L7.3 4.7H5.5l11.3 14.5z",
  },
  linkedin: {
    label: "LinkedIn",
    path: "M6.9 8.8H3.6V20h3.3V8.8zM5.3 3.5a1.9 1.9 0 1 0 0 3.9 1.9 1.9 0 0 0 0-3.9zM20.4 13.6c0-3-1.6-5-4.4-5-1.4 0-2.4.8-2.8 1.5V8.8H10V20h3.3v-5.6c0-1.5.3-2.9 2.1-2.9 1.8 0 1.8 1.7 1.8 3V20h3.3v-6.4z",
  },
};

/** Social links. Accounts without a URL yet render as muted, non-clickable icons. */
export function SocialIcons({ label, comingSoon }: { label: string; comingSoon: string }) {
  return (
    <ul aria-label={label} className="flex flex-wrap items-center gap-2">
      {(Object.keys(ICONS) as (keyof typeof ICONS)[]).map((key) => {
        const url = SITE.social[key];
        const icon = (
          <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="currentColor">
            <path d={ICONS[key].path} />
          </svg>
        );
        const base = "inline-flex h-11 w-11 items-center justify-center rounded-full border border-line";
        return (
          <li key={key}>
            {url ? (
              <a href={url} target="_blank" rel="noopener noreferrer" aria-label={ICONS[key].label} className={`${base} bg-white text-ink transition-colors hover:border-brand-500 hover:text-brand-600`}>
                {icon}
              </a>
            ) : (
              <span title={`${ICONS[key].label} — ${comingSoon}`} aria-label={`${ICONS[key].label} (${comingSoon})`} className={`${base} text-ink-muted/60`}>
                {icon}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
