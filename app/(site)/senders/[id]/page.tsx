import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Check, Star } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getTranslations } from "@/lib/i18n/server";
import { formatDate } from "@/lib/format";
import { cityName } from "@/components/journeys/JourneyCard";
import { SenderStars } from "@/components/reviews/SenderRating";
import { SENDER_TAGS } from "@/lib/reviews";
import type { MessageKey } from "@/lib/i18n/translate";

export const generateMetadata = localizedMetadata({ title: "Sender profile", robots: { index: false, follow: false } }, "meta.titles.senderProfile");

type Profile = {
  id: string;
  display_name: string;
  country: string | null;
  kyc_verified: boolean;
  member_since: string;
  parcels_delivered: number;
  avg_rating: number | null;
  review_count: number;
  tag_counts: Record<string, number>;
  reviews: { id: string; rating: number; comment: string | null; created_at: string; tags: string[]; reviewer: string; from: string; to: string }[];
};

export default async function SenderProfilePage({ params }: PageProps<"/senders/[id]">) {
  const { id } = await params;
  await requireUser(`/senders/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("sender_profile", { p_id: id });
  const p = data as Profile | null;
  if (!p) notFound();
  const { t, locale } = await getTranslations();
  const avg = p.avg_rating === null ? null : Number(p.avg_rating);
  const tags = SENDER_TAGS.filter((k) => (p.tag_counts?.[k] ?? 0) > 0);

  return (
    <section className="container-page max-w-3xl py-12 lg:py-16">
      <p className="text-sm font-semibold text-ink-muted">{t("senderProfile.kicker")}</p>
      <h1 className="h1-page mt-1 flex flex-wrap items-center gap-3">
        {p.display_name}
        {p.kyc_verified && (
          <span className="badge-success inline-flex items-center gap-1 text-sm"><BadgeCheck aria-hidden className="h-4 w-4" /> {t("journeys.card.verified")}</span>
        )}
      </h1>
      <p className="mt-2 text-ink-muted">
        {p.country ? `${p.country} · ` : ""}
        {t("senderProfile.memberSince", { date: formatDate(p.member_since, locale, false) })}
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-card border border-line bg-surface p-4">
          <dt className="text-sm text-ink-muted">{t("senderProfile.rating")}</dt>
          <dd className="mt-1">
            {avg && Number(p.review_count) > 0 ? (
              <>
                <span className="flex items-center gap-1 text-2xl font-extrabold">
                  <Star aria-hidden className="h-6 w-6 fill-accent-500 text-accent-500" /> {avg.toFixed(1)}
                </span>
                <span className="block text-sm text-ink-muted">
                  {Number(p.review_count) === 1 ? t("senderProfile.oneReview") : t("senderProfile.reviews", { count: Number(p.review_count) })}
                </span>
              </>
            ) : (
              <SenderStars t={t} avg={null} count={0} />
            )}
          </dd>
        </div>
        <div className="rounded-card border border-line bg-surface p-4">
          <dt className="text-sm text-ink-muted">{t("senderProfile.delivered")}</dt>
          <dd className="mt-1 text-2xl font-extrabold">{p.parcels_delivered}</dd>
        </div>
      </dl>

      {tags.length > 0 && (
        <div className="mt-6">
          <h2 className="h3-card">{t("senderProfile.travellersSay")}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {tags.map((k) => (
              <li key={k} className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-bg px-4 py-2 text-sm font-semibold text-success">
                <Check aria-hidden className="h-4 w-4" strokeWidth={2.5} /> {t(`reviewTags.${k}` as MessageKey)} · {p.tag_counts[k]}
              </li>
            ))}
          </ul>
        </div>
      )}

      <h2 className="h3-card mt-8">{t("senderProfile.reviewsTitle")}</h2>
      {p.reviews.length === 0 ? (
        <p className="mt-3 rounded-card border border-dashed border-line p-6 text-center text-ink-muted">{t("senderProfile.noReviews")}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {p.reviews.map((r) => (
            <li key={r.id} className="card p-4 sm:p-6 bg-white">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex" aria-label={t("match.review.star", { n: r.rating })}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} aria-hidden className={`h-4 w-4 ${n <= r.rating ? "fill-accent-500 text-accent-500" : "text-line"}`} />
                  ))}
                </span>
                <span className="text-sm text-ink-muted">
                  {r.reviewer} · {cityName(t, r.from)} → {cityName(t, r.to)} · {formatDate(r.created_at, locale, false)}
                </span>
              </div>
              {r.tags?.length > 0 && (
                <p className="mt-2 flex flex-wrap gap-1">
                  {r.tags.map((k) => (
                    <span key={k} className="badge-info">{t(`reviewTags.${k}` as MessageKey)}</span>
                  ))}
                </p>
              )}
              {r.comment && <p className="mt-2">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-8 text-sm text-ink-muted">{t("senderProfile.note")}</p>
      <Link href="/dashboard" className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand-600">← {t("alerts.back")}</Link>
    </section>
  );
}
