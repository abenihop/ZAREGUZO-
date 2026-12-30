import { ListChecks, MessageSquare, Wallet, PackageCheck, LifeBuoy, ClipboardCheck } from "lucide-react";
import type { Translator } from "@/lib/i18n/translate";

const item = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold";

/** Phone-only bar on a booking page: jump to the timeline, chat, and the one action due. */
export function BookingActionBar({ t, matchId, primary, chat }: { t: Translator; matchId: string; primary: "pay" | "handover" | "review" | null; chat: boolean }) {
  const main = primary === "review"
    ? { href: "#review", Icon: ClipboardCheck, label: t("mobileBar.review") }
    : primary === "pay"
    ? { href: "#payment", Icon: Wallet, label: t("mobileBar.pay") }
    : primary === "handover"
      ? { href: "#handover", Icon: PackageCheck, label: t("mobileBar.handover") }
      : { href: `/dashboard/support?booking=${matchId}#new-request`, Icon: LifeBuoy, label: t("mobileBar.help") };
  return (
    <>
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))] lg:hidden print:hidden" />
      <nav aria-label={t("mobileBar.bookingLabel")} data-testid="booking-bar" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] lg:hidden print:hidden">
        <div className="mx-auto flex max-w-lg items-stretch gap-1 px-2 py-1">
          <a href="#timeline" className={`${item} text-ink-muted hover:text-brand-600`}>
            <ListChecks aria-hidden className="h-5 w-5" strokeWidth={2} /> {t("mobileBar.timeline")}
          </a>
          {chat && (
            <a href="#chat" className={`${item} text-ink-muted hover:text-brand-600`}>
              <MessageSquare aria-hidden className="h-5 w-5" strokeWidth={2} /> {t("mobileBar.chat")}
            </a>
          )}
          <a href={main.href} className={`${item} ${primary ? "bg-brand-600 text-white" : "text-ink-muted hover:text-brand-600"}`}>
            <main.Icon aria-hidden className="h-5 w-5" strokeWidth={2} /> {main.label}
          </a>
        </div>
      </nav>
    </>
  );
}
