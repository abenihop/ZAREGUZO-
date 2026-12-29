"use client";

import { toast } from "@/lib/toast";
import { useState } from "react";
import { Check, Copy, Gift, MessageCircle, Share2 } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import { useLanguage } from "@/components/i18n/LanguageProvider";

type Stats = { joined: number; verified: number; booked: number };

/** Dashboard card with the member's personal invite link. */
export function InviteCard({ link, stats }: { link: string; stats: Stats }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const message = t("referral.card.shareText", { link });

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const el = document.getElementById("invite-link") as HTMLInputElement | null;
      el?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    toast("toast.linkCopied");
    setTimeout(() => setCopied(false), 2500);
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Zareguzo", text: message });
        return;
      } catch {
        // cancelled: fall through to nothing
        return;
      }
    }
    await copy();
  }

  return (
    <section aria-labelledby="invite-title" className="card mt-10 bg-white p-5 sm:p-6">
      <h2 id="invite-title" className="flex items-center gap-3 text-xl font-extrabold"><IconBox icon={Gift} />{t("referral.card.title")}</h2>
      <p className="mt-1 text-sm text-ink-muted">{t("referral.card.body")}</p>

      <label htmlFor="invite-link" className="field-label mt-4">{t("referral.card.yourLink")}</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id="invite-link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="field-input min-w-0 flex-1 font-mono text-sm" />
        <button type="button" onClick={copy} className="btn-secondary w-full sm:w-auto" aria-live="polite">
          {copied ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
          {copied ? t("referral.card.copied") : t("referral.card.copy")}
        </button>
      </div>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary w-full sm:w-auto"
        >
          <MessageCircle aria-hidden className="h-4 w-4" strokeWidth={2} /> {t("referral.card.whatsapp")}
        </a>
        <button type="button" onClick={share} className="btn-secondary w-full sm:w-auto">
          <Share2 aria-hidden className="h-4 w-4" /> {t("referral.card.share")}
        </button>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        {[
          [t("referral.card.joined"), stats.joined],
          [t("referral.card.verified"), stats.verified],
          [t("referral.card.booked"), stats.booked],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg bg-surface p-3">
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="text-2xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
