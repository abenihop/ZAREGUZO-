"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Link2, Mail, MessageSquare, Share2 } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { toast, toastError } from "@/lib/toast";
import { copyText, nativeShare } from "@/lib/share";
import { FacebookIcon, TelegramIcon, WhatsAppIcon } from "./BrandIcons";

/**
 * A "Share" button that always does something: the phone's share sheet
 * where it works, otherwise a small menu (WhatsApp, Telegram, Facebook,
 * email, text message, copy link).
 */
export function ShareMenu({
  url,
  text,
  className = "btn-secondary gap-2",
  testId = "share-menu",
}: {
  url: string;
  text: string;
  className?: string;
  testId?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const full = () => (url.startsWith("/") ? window.location.origin + url : url);
  const withLink = () => (text.includes(full()) ? text : `${text} ${full()}`);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function onShare() {
    if (open) return setOpen(false);
    const r = await nativeShare({ title: "Zareguzo", text: text.includes(full()) ? text.replace(full(), "").trim() : text, url: full() });
    if (r === "unavailable") setOpen(true);
  }

  async function copy() {
    if (await copyText(full())) {
      setCopied(true);
      toast("toast.linkCopied");
      setTimeout(() => setCopied(false), 2500);
      setOpen(false);
    } else toastError();
  }

  const enc = encodeURIComponent;
  const items = [
    { key: "whatsapp", label: t("share.whatsapp"), Icon: WhatsAppIcon, tone: "text-[#128C4B]", href: () => `https://wa.me/?text=${enc(withLink())}` },
    { key: "telegram", label: t("share.telegram"), Icon: TelegramIcon, tone: "text-[#229ED9]", href: () => `https://t.me/share/url?url=${enc(full())}&text=${enc(text.replace(full(), "").trim())}` },
    { key: "facebook", label: t("share.facebook"), Icon: FacebookIcon, tone: "text-[#1877F2]", href: () => `https://www.facebook.com/sharer/sharer.php?u=${enc(full())}` },
    { key: "email", label: t("share.email"), Icon: Mail, tone: "text-brand-600", href: () => `mailto:?subject=${enc("Zareguzo")}&body=${enc(withLink())}` },
    { key: "sms", label: t("share.sms"), Icon: MessageSquare, tone: "text-brand-600", href: () => `sms:?&body=${enc(withLink())}` },
  ];
  const row = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold text-ink hover:bg-surface focus-visible:bg-surface focus-visible:outline-none";

  return (
    <div ref={wrap} className="relative">
      <button type="button" onClick={onShare} className={`${className} w-full`} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} data-testid={testId}>
        <Share2 aria-hidden className="h-4 w-4" /> {t("share.button")}
      </button>
      {open && (
        <div id={menuId} role="menu" className="absolute left-0 right-0 z-30 mt-2 min-w-56 rounded-card border border-line bg-white p-1.5 shadow-lg sm:right-auto" data-testid={`${testId}-list`}>
          {items.map(({ key, label, Icon, tone, href }) => (
            <a key={key} role="menuitem" href={href()} target={key === "email" || key === "sms" ? undefined : "_blank"} rel="noopener noreferrer" className={row} onClick={() => setOpen(false)} data-share={key}>
              <Icon className={`h-5 w-5 shrink-0 ${tone}`} /> {label}
            </a>
          ))}
          <button type="button" role="menuitem" onClick={copy} className={row} data-share="copy">
            {copied ? <Check aria-hidden className="h-5 w-5 text-success" /> : <Link2 aria-hidden className="h-5 w-5 text-brand-600" />} {t("share.copy")}
          </button>
        </div>
      )}
    </div>
  );
}
