"use client";

import { toast } from "@/lib/toast";
import { useState } from "react";
import { Check, Copy, Gift, Share2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/share/BrandIcons";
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
    <section aria-labelledby="invite-title" className="card mt-10 bg-white p-5 sm:p-8" data-testid="invite-card">
      <div className="flex items-start gap-4">
        <IconBox icon={Gift} size="lg" />
        <div className="min-w-0">
          <h2 id="invite-title" className="text-xl font-extrabold">{t("referral.card.title")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("referral.card.body")}</p>
        </div>
      </div>

      <label htmlFor="invite-link" className="field-label mt-6">{t("referral.card.yourLink")}</label>
      <div className="flex flex-col gap-2 rounded-full sm:flex-row sm:items-center sm:gap-0 sm:border sm:border-line sm:bg-surface sm:p-1 sm:focus-within:border-brand-500 sm:focus-within:ring-2 sm:focus-within:ring-brand-500/20">
        <input
          id="invite-link"
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="field-input min-w-0 flex-1 truncate rounded-full bg-surface font-mono text-sm sm:border-0 sm:bg-transparent sm:shadow-none sm:ring-0 sm:focus:ring-0"
        />
        <button type="button" onClick={copy} className="btn-primary w-full shrink-0 gap-2 px-5 sm:w-auto" aria-live="polite" data-testid="invite-copy">
          {copied ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
          {copied ? t("referral.card.copied") : t("referral.card.copy")}
        </button>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:flex">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary gap-2 border-[#25D366]/40 hover:border-[#25D366] hover:bg-[#25D366]/5"
          data-testid="invite-whatsapp"
        >
          <WhatsAppIcon className="h-5 w-5 text-[#1DA851]" /> {t("referral.card.whatsapp")}
        </a>
        <button type="button" onClick={share} className="btn-secondary gap-2" data-testid="invite-share">
          <Share2 aria-hidden className="h-4 w-4" /> {t("referral.card.share")}
        </button>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3" data-testid="invite-stats">
        {[
          [t("referral.card.joined"), stats.joined],
          [t("referral.card.verified"), stats.verified],
          [t("referral.card.booked"), stats.booked],
        ].map(([label, value]) => (
          <div key={String(label)} className="flex flex-col-reverse items-center rounded-card border border-line bg-surface px-2 py-3 text-center sm:py-4">
            <dt className="mt-0.5 text-xs font-medium text-ink-muted sm:text-sm">{label}</dt>
            <dd className="text-2xl font-extrabold sm:text-3xl">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink-muted">{t("referral.card.note")}</p>
    </section>
  );
}
