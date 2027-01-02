import { withShare } from "@/lib/share-meta";
import type { MessageKey } from "@/lib/i18n/translate";
import type { Metadata } from "next";
import Link from "next/link";
import { ShareButtons } from "@/components/share/ShareButtons";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, Package, Plane, Star } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatKg, formatMoney, formatMonthYear } from "@/lib/format";
import { cityName } from "@/components/journeys/JourneyCard";
import { FollowButton } from "@/components/follow/FollowButton";
import { getCurrentUser } from "@/lib/auth/session";
import type { CurrencyCode } from "@/types/database";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { getTravellerTrust } from "@/lib/trust";
import { TopTravellerBadge, TrustFacts } from "@/components/trust/TrustBadges";

type Review = { id: string; rating: number; comment: string | null; created_at: string; reviewer: string; from: string; to: string; tags?: string[] };
type Upcoming = { id: string; from: string; to: string; flight_date: string; remaining_kg: number; price_per_kg: number; currency: CurrencyCode };
type Profile = {
  id: string; display_name: string; country: string | null; member_since: string;
  deliveries_completed: number; trips_completed: number; avg_rating: number | null; review_count: number;
  rating_breakdown: Record<string, number>; reviews: Review[]; upcoming: Upcoming[];
};

const UUID = /^[0-9a-f-]{36}$/i;

async function load(id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const [{ data }, { data: pub }] = await Promise.all([
    supabase.rpc("traveller_profile", { p_id: id }),
    supabase.from("public_profiles").select("avatar_url").eq("id", id).maybeSingle(),
  ]);
  const p = (data as unknown as Profile | null) ?? null;
  if (!p) return null;
  const trust = (await getTravellerTrust([id])).get(id);
  return { ...p, avatar_url: (pub?.avatar_url as string | null | undefined) ?? null, trust };
}

export async function generateMetadata({ params }: PageProps<"/travellers/[id]">): Promise<Metadata> {
  const p = await load((await params).id);
  const { t, locale } = await getTranslations();
  if (!p) return { title: locale === "am" ? t("meta.titles.traveller") : "Traveller" };
  const meta = {
    title: locale === "am" ? t("meta.titles.travellerTitle", { name: p.display_name }) : `${p.display_name}: verified Zareguzo traveller`,
    description: `${p.display_name} is an ID-verified traveller on Zareguzo with ${p.deliveries_completed} completed deliveries.`,
  };
  // Their profile photo when they have one (a small square card), else the airplane photo.
  return p.avatar_url
    ? withShare(`/travellers/${p.id}`, meta, { image: { url: p.avatar_url, alt: p.display_name }, card: "summary" })
    : withShare(`/travellers/${p.id}`, meta);
}

function Stars({ value, label }: { value: number; label: string }) {
  return (
    <span className="inline-flex" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={`h-4 w-4 ${n <= Math.round(value) ? "fill-accent-500 text-accent-500" : "text-line"}`} />
      ))}
    </span>
  );
}

export default async function TravellerPage({ params }: PageProps<"/travellers/[id]">) {
  const { id } = await params;
  const p = await load(id);
  if (!p) notFound();
  const { t, locale } = await getTranslations();
  const viewer = await getCurrentUser();
  let following = false;
  if (viewer?.profile && viewer.id !== id) {
    const supabase = await createClient();
    const { data: f } = await supabase.from("traveller_follows").select("traveller_id").eq("traveller_id", id).maybeSingle();
    following = Boolean(f);
  }
  const month = (iso: string) => formatMonthYear(iso, locale);
  const total = Number(p.review_count);
  const avg = p.avg_rating === null ? null : Number(p.avg_rating);

  return (
    <section className="container-page py-12 lg:py-16">
      <Breadcrumbs label={t("crumbs.label")} items={[{ label: t("crumbs.home"), href: "/" }, { label: t("crumbs.travellers"), href: "/live-journeys" }, { label: p.display_name }]} />

      <div className="mt-4 card p-4 sm:p-6 bg-white hover:shadow-none">
        <p className="text-sm font-semibold text-ink-muted">{t("journeys.detail.traveller")}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          {p.avatar_url && (
            // eslint-disable-next-line @next/next/no-img-element -- member photo from our own storage
            <img src={p.avatar_url} alt="" className="h-14 w-14 rounded-full border border-line object-cover" data-testid="traveller-avatar" />
          )}
          <h1 className="h1-page">{p.display_name}</h1>
          <span className="badge-success">
            <BadgeCheck aria-hidden className="h-3.5 w-3.5" /> {t("journeys.card.verified")}
          </span>
          {p.trust?.top_traveller && <TopTravellerBadge t={t} />}
        </div>
        <div className="mt-3">
          <TrustFacts t={t} locale={locale} trust={p.trust ?? { deliveries_completed: p.deliveries_completed, reply_minutes: null, top_traveller: false }} memberSince={p.member_since} />
        </div>
        {p.trust?.top_traveller && <p className="mt-2 text-xs text-ink-muted">{t("trust.top")}: {t("trust.topHint")}</p>}
        <details className="mt-2 text-xs text-ink-muted">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-brand-600">{t("trust.howTitle")}</summary>
          <p className="pb-2">{t("trust.how")}</p>
        </details>
        {viewer?.id !== id && (
          <div className="mt-4">
            <FollowButton travellerId={id} following={following} loggedIn={Boolean(viewer?.profile)} name={p.display_name} />
          </div>
        )}
        <ShareButtons className="mt-4" url={`/travellers/${id}`} text={t("share.profile", { name: p.display_name })} label={t("share.label")} />

        <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-line bg-surface p-4">
            <dt className="text-sm text-ink-muted">{t("traveller.rating")}</dt>
            <dd className="mt-1 flex items-center gap-2 text-2xl font-extrabold">
              {avg !== null && total > 0 ? (
                <>
                  {avg.toFixed(1)} <Stars value={avg} label={t("traveller.outOf5", { n: avg.toFixed(1) })} />
                </>
              ) : (
                <span className="text-base font-bold">{t("journeys.card.newTraveller")}</span>
              )}
            </dd>
            <p className="mt-1 text-xs text-ink-muted">{total === 1 ? t("journeys.card.oneReview") : t("journeys.card.reviews", { count: total })}</p>
          </div>
          <div className="rounded-lg border border-line bg-surface p-4">
            <dt className="text-sm text-ink-muted">{t("traveller.deliveries")}</dt>
            <dd className="mt-1 text-2xl font-extrabold">{p.deliveries_completed}</dd>
          </div>
          <div className="rounded-lg border border-line bg-surface p-4">
            <dt className="text-sm text-ink-muted">{t("traveller.trips")}</dt>
            <dd className="mt-1 text-2xl font-extrabold">{p.trips_completed}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section aria-labelledby="reviews-title" className="card p-4 sm:p-6 bg-white hover:shadow-none">
          <h2 id="reviews-title" className="h3-card">{t("traveller.reviewsTitle")}</h2>
          {total > 0 && (
            <ul className="mt-4 space-y-1.5" aria-label={t("traveller.breakdown")}>
              {[5, 4, 3, 2, 1].map((n) => {
                const c = Number(p.rating_breakdown?.[String(n)] ?? 0);
                return (
                  <li key={n} className="flex items-center gap-3 text-sm">
                    <span className="w-14 shrink-0 text-ink-muted">{n === 1 ? t("traveller.oneStar") : t("match.review.star", { n })}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface" aria-hidden>
                      <span className="block h-full rounded-full bg-accent-500" style={{ width: `${(c / total) * 100}%` }} />
                    </span>
                    <span className="w-6 shrink-0 text-right font-semibold">{c}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {p.reviews.length === 0 ? (
            <p className="mt-4 rounded-lg bg-surface p-4 text-ink-muted">{t("traveller.noReviews")}</p>
          ) : (
            <ul className="mt-5 divide-y divide-line">
              {p.reviews.map((r) => (
                <li key={r.id} className="py-4 first:pt-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars value={r.rating} label={t("traveller.outOf5", { n: String(r.rating) })} />
                    <span className="font-bold">{r.reviewer}</span>
                    <span className="text-sm text-ink-muted">· {month(r.created_at)}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {cityName(t, r.from)} → {cityName(t, r.to)}
                  </p>
                  {(r.tags?.length ?? 0) > 0 && (
                    <p className="mt-2 flex flex-wrap gap-1">
                      {r.tags!.map((k) => (
                        <span key={k} className="badge-info">{t(`reviewTags.${k}` as MessageKey)}</span>
                      ))}
                    </p>
                  )}
                  {r.comment && <p className="mt-2 whitespace-pre-line break-words">{r.comment}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-ink-muted">{t("traveller.reviewsNote")}</p>
        </section>

        <section aria-labelledby="upcoming-title" className="card p-4 sm:p-6 bg-white hover:shadow-none">
          <h2 id="upcoming-title" className="h3-card">{t("traveller.upcoming")}</h2>
          {p.upcoming.length === 0 ? (
            <p className="mt-4 rounded-lg bg-surface p-4 text-ink-muted">{t("traveller.noUpcoming")}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {p.upcoming.map((u) => (
                <li key={u.id}>
                  <Link href={`/live-journeys/${u.id}`} className="block rounded-lg border border-line bg-surface p-4 hover:border-brand-500">
                    <p className="flex flex-wrap items-center gap-2 font-bold">
                      <Plane aria-hidden className="h-4 w-4 text-brand-600" /> {cityName(t, u.from)} <span className="text-accent-500">→</span> {cityName(t, u.to)}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
                      <span className="inline-flex items-center gap-1"><CalendarDays aria-hidden className="h-4 w-4" /> {formatDate(u.flight_date, locale)}</span>
                      <span className="inline-flex items-center gap-1"><Package aria-hidden className="h-4 w-4" /> {t("journeys.card.kgLeft", { kg: formatKg(u.remaining_kg) })}</span>
                      <span>{t("journeys.card.perKg", { price: formatMoney(u.price_per_kg, u.currency, locale) })}</span>
                    </p>
                    <span className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand-600">{t("journeys.card.book")} →</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
