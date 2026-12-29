"use client";

import { Check, Link2, Share2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { FacebookIcon, TelegramIcon, WhatsAppIcon } from "./BrandIcons";

type Network = "whatsapp" | "telegram" | "facebook";
const noop = () => () => {};

/**
 * A light share row: native share sheet where the phone has one, then
 * WhatsApp, Telegram, (Facebook) and Copy link. `url` may be a path; it is
 * made absolute in the browser.
 */
export function ShareButtons({
  url,
  text,
  networks = ["whatsapp", "telegram"],
  label,
  className = "",
}: {
  url: string;
  text: string;
  networks?: Network[];
  label?: string;
  className?: string;
}) {
  const t = useT();
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  // The phone's own share sheet, on touch devices that have one.
  const native = useSyncExternalStore(noop, () => typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches, () => false);
  const full = origin && url.startsWith("/") ? origin + url : url;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(id);
  }, [copied]);

  const u = encodeURIComponent(full);
  const links: Record<Network, { href: string; Icon: typeof WhatsAppIcon; name: string; tone: string }> = {
    whatsapp: { href: `https://wa.me/?text=${encodeURIComponent(`${text} ${full}`)}`, Icon: WhatsAppIcon, name: t("share.whatsapp"), tone: "text-[#128C4B]" },
    telegram: { href: `https://t.me/share/url?url=${u}&text=${encodeURIComponent(text)}`, Icon: TelegramIcon, name: t("share.telegram"), tone: "text-[#229ED9]" },
    facebook: { href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, Icon: FacebookIcon, name: t("share.facebook"), tone: "text-[#1877F2]" },
  };

  async function copy() {
    try {
      await navigator.clipboard.writeText(full);
    } catch {
      window.prompt(t("share.copy"), full);
      return;
    }
    setCopied(true);
  }

  const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-500";

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} data-testid="share">
      {label && <p className="mr-1 text-sm font-semibold text-ink-muted">{label}</p>}
      {native && (
        <button
          type="button"
          className={btn}
          onClick={() => navigator.share({ title: "Zareguzo", text, url: full }).catch(() => undefined)}
        >
          <Share2 aria-hidden className="h-4 w-4" /> {t("share.button")}
        </button>
      )}
      {networks.map((n) => {
        const { href, Icon, name, tone } = links[n];
        return (
          <a key={n} href={href} target="_blank" rel="noopener noreferrer" className={btn} data-network={n}>
            <Icon className={`h-5 w-5 ${tone}`} /> {name}
          </a>
        );
      })}
      <button type="button" onClick={copy} className={btn} data-testid="share-copy">
        {copied ? <Check aria-hidden className="h-4 w-4 text-success" /> : <Link2 aria-hidden className="h-4 w-4" />} {t("share.copy")}
      </button>
      <span role="status" aria-live="polite" className={`text-sm font-semibold text-success transition-opacity ${copied ? "opacity-100" : "opacity-0"}`}>
        {copied ? t("share.copied") : ""}
      </span>
    </div>
  );
}
