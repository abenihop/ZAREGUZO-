import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, nowMs } from "@/lib/format";
import { bookingRef } from "@/lib/support/topics";
import { Thread } from "@/components/support/Thread";
import { ReplyForm } from "@/components/support/ReplyForm";
import type { MessageKey } from "@/lib/i18n/translate";
import type { SupportStatus } from "@/types/database";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Support request", robots: { index: false } }, "meta.titles.supportRequest");

const BADGE: Record<SupportStatus, string> = { open: "badge-warning", answered: "badge-info", closed: "badge-success" };

export default async function SupportTicketPage({ params }: PageProps<"/dashboard/support/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const user = await requireUser(`/dashboard/support/${id}`);
  const { t, locale } = await getTranslations();
  const supabase = await createClient();
  const { data: tk } = await supabase.from("support_tickets").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!tk) notFound();
  const { data: messages } = await supabase.from("support_messages").select("*").eq("ticket_id", id).order("created_at");
  const closedLongAgo = tk.status === "closed" && tk.closed_at !== null && nowMs() - new Date(tk.closed_at).getTime() > 30 * 86400000;

  return (
    <section className="container-page max-w-3xl py-12 lg:py-16">
      <PageTrail back={"/dashboard/support"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("crumbs.support"), href: "/dashboard/support" }, { label: tk.subject }]} />
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <h1 className="h1-page break-words">{tk.subject}</h1>
        <span className={BADGE[tk.status]} data-testid="ticket-status">{t(`support.status.${tk.status}` as MessageKey)}</span>
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        {t("support.reference", { ref: tk.reference })} · {t(`support.topics.${tk.topic}` as MessageKey)}
        {tk.match_id && (
          <>
            {" · "}
            <Link href={`/dashboard/matches/${tk.match_id}`} className="font-semibold text-brand-600 hover:underline">
              {t("support.aboutBooking", { ref: bookingRef(tk.match_id) })}
            </Link>
          </>
        )}
      </p>

      <div className="mt-6">
        <Thread messages={messages ?? []} you={t("support.you")} team={t("support.team")} date={(iso) => formatDateTime(iso, locale)} />
      </div>

      <div className="mt-6">
        {closedLongAgo ? (
          <p className="rounded-card bg-surface p-4 text-ink-muted ring-1 ring-line">{t("support.closedOld")}</p>
        ) : (
          <>
            {tk.status === "closed" && <p className="mb-3 text-sm text-ink-muted">{t("support.closedNote")}</p>}
            <ReplyForm ticketId={tk.id} canClose={tk.status !== "closed"} />
          </>
        )}
      </div>
    </section>
  );
}
