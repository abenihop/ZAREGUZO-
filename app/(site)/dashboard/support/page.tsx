import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getMatches } from "@/lib/matches";
import { formatDate } from "@/lib/format";
import { cityName } from "@/components/journeys/JourneyCard";
import { bookingRef } from "@/lib/support/topics";
import { NewTicketForm } from "@/components/support/NewTicketForm";
import type { MessageKey } from "@/lib/i18n/translate";
import type { SupportStatus } from "@/types/database";
import { PageTrail } from "@/components/nav/PageTrail";
import { serverEnv } from "@/lib/env";
import { helpIndex } from "@/lib/help/articles";
import { BookOpen } from "lucide-react";

export const generateMetadata = localizedMetadata({ title: "Help and support", robots: { index: false } }, "meta.titles.support");

const BADGE: Record<SupportStatus, string> = { open: "badge-warning", answered: "badge-info", closed: "badge-success" };

export default async function SupportPage({ searchParams }: PageProps<"/dashboard/support">) {
  const sp = await searchParams;
  const user = await requireUser("/dashboard/support");
  const { t, locale } = await getTranslations();
  const supabase = await createClient();
  const [{ data: tickets }, matches] = await Promise.all([
    supabase.from("support_tickets").select("*").eq("user_id", user.id).order("last_message_at", { ascending: false }).limit(50),
    getMatches({ limit: 30 }),
  ]);
  const bookings = matches
    .filter((m) => m.sender_id === user.id || m.traveler_id === user.id)
    .map((m) => ({
      id: m.id,
      label: `${bookingRef(m.id)} · ${m.trip ? `${cityName(t, m.trip.departure_city)} → ${cityName(t, m.trip.destination_city)}` : ""}`,
    }));
  const wanted = typeof sp.booking === "string" && bookings.some((b) => b.id === sp.booking) ? sp.booking : undefined;

  return (
    <section className="container-page py-12 lg:py-16">
      <PageTrail back={"/dashboard"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("support.pageTitle") }]} />
      <h1 className="h1-page mt-2">{t("support.pageTitle")}</h1>
      <p className="mt-2 max-w-2xl text-ink-muted">{t("support.intro")}</p>
      <Link href="/help" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand-700 hover:underline" data-testid="support-help-link">
        <BookOpen aria-hidden className="h-5 w-5" /> {t("helpCentre.allArticles")} →
      </Link>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="card p-4 sm:p-6 bg-white">
          <h2 className="h3-card">{t("support.newTitle")}</h2>
          <div className="mt-4">
            <NewTicketForm bookings={bookings} defaultBooking={wanted} helpIndex={helpIndex(locale, serverEnv.platformFeePercent())} />
          </div>
        </div>
        <div>
          <h2 className="h3-card">{t("support.myRequests")}</h2>
          {!tickets?.length ? (
            <p className="mt-3 text-ink-muted">{t("support.empty")}</p>
          ) : (
            <ul className="mt-3 space-y-3" data-testid="my-requests">
              {tickets.map((tk) => (
                <li key={tk.id}>
                  <Link href={`/dashboard/support/${tk.id}`} className="card block bg-white px-4 py-3 hover:border-brand-500">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold break-words">{tk.subject}</span>
                      <span className={BADGE[tk.status]}>{t(`support.status.${tk.status}` as MessageKey)}</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">
                      {tk.reference} · {t("support.updated", { date: formatDate(tk.last_message_at, locale, false) })}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
