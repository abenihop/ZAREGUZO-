import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { isMember } from "@/lib/auth/member";
import { notFound } from "next/navigation";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";
import { getJourney } from "@/lib/journeys";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatKg, formatMoney } from "@/lib/format";
import { cityName, Rating } from "@/components/journeys/JourneyCard";
import { TopTravellerBadge, TrustFacts } from "@/components/trust/TrustBadges";
import { BookingForm } from "@/components/journeys/BookingForm";
import { FollowButton } from "@/components/follow/FollowButton";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";

export const generateMetadata = localizedMetadata({ title: "Journey details" }, "meta.titles.journey");

export default async function JourneyPage({ params, searchParams }: PageProps<"/live-journeys/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const journey = await getJourney(id);
  if (!journey) notFound();

  const [{ t, locale }, user] = await Promise.all([getTranslations(), getCurrentUser()]);
  const j = journey;
  const preselect = typeof sp.item === "string" ? sp.item : undefined;
  const here = `/live-journeys/${j.id}${preselect ? `?item=${preselect}` : ""}`;
  const profile = user?.profile;
  let following = false;
  if (profile && user.id !== j.traveler_id) {
    const sb = await createClient();
    following = Boolean((await sb.from("traveller_follows").select("traveller_id").eq("traveller_id", j.traveler_id).maybeSingle()).data);
  }

  let items: { id: string; description: string; weight_kg: number }[] = [];
  if (profile && isMember(profile) && profile.id !== j.traveler_id) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("items")
      .select("id, description, weight_kg")
      .eq("sender_id", profile.id)
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(20);
    items = data ?? [];
  }


  return (
    <section className="container-page py-12 lg:py-16">
      <Breadcrumbs
        label={t("crumbs.label")}
        items={[{ label: t("crumbs.home"), href: "/" }, { label: t("crumbs.liveJourneys"), href: `/live-journeys${preselect ? `?item=${preselect}` : ""}` }, { label: j.traveller.display_name }]}
      />

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <div className="space-y-6">
          <div className="card p-4 sm:p-6 bg-white hover:shadow-none">
            <p className="text-sm font-semibold text-ink-muted">{t("journeys.detail.traveller")}</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="h1-page">{j.traveller.display_name}</h1>
              <span className="badge-success">
                <BadgeCheck aria-hidden className="h-3.5 w-3.5" />
                {t("journeys.card.verified")}
              </span>
              {j.trust?.top_traveller && <TopTravellerBadge t={t} />}
            </div>
            <div className="mt-2">
              <Rating t={t} avg={j.traveller.avg_rating} count={j.traveller.review_count} />
            </div>
            <div className="mt-3">
              <TrustFacts t={t} locale={locale} trust={j.trust} memberSince={j.traveller.member_since} />
            </div>
            <Link href={`/travellers/${j.traveler_id}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">
              {t("traveller.viewProfile")} →
            </Link>
            {user?.id !== j.traveler_id && (
              <div className="mt-3">
                <FollowButton travellerId={j.traveler_id} following={following} loggedIn={Boolean(profile)} name={j.traveller.display_name} />
              </div>
            )}
          </div>

          <div className="card p-4 sm:p-6 bg-white hover:shadow-none">
            <p className="text-2xl font-extrabold">
              {cityName(t, j.departure_city)} <span className="text-accent-500">→</span> {cityName(t, j.destination_city)}
            </p>
            <dl className="mt-5 grid gap-4 lg:gap-6 sm:grid-cols-2">
              {[
                [t("journeys.detail.flightDate"), formatDate(j.flight_date, locale)],
                [t("journeys.detail.airline"), j.airline || t("journeys.detail.notSaid")],
                [t("journeys.detail.space"), t("journeys.card.kgLeft", { kg: formatKg(j.remaining_kg) })],
                [t("journeys.detail.price"), t("journeys.card.perKg", { price: formatMoney(j.price_per_kg, j.currency, locale) })],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-line bg-surface p-4">
                  <dt className="text-sm text-ink-muted">{k}</dt>
                  <dd className="mt-1 text-lg font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-ink-muted">
              {t("journeys.detail.estimate", { kg: 5, price: formatMoney(5 * Number(j.price_per_kg), j.currency, locale) })}
            </p>
          </div>
        </div>

        <aside id="book" className="scroll-mt-24 rounded-card border-2 border-brand-500 bg-white p-6 lg:sticky lg:top-24">
          <h2 className="h3-card">{t("journeys.detail.bookTitle")}</h2>
          <div className="mt-4">
            {!user ? (
              <div className="space-y-3">
                <Link href={`/login?next=${encodeURIComponent(`${here}#book`)}`} className="btn-primary w-full">
                  {t("journeys.detail.signIn")}
                </Link>
                <Link href={`/signup?role=sender&next=${encodeURIComponent(`${here}#book`)}`} className="btn-secondary w-full">
                  {t("journeys.detail.signUp")}
                </Link>
              </div>
            ) : profile?.id === j.traveler_id ? (
              <p className="text-ink-muted">{t("journeys.detail.ownTrip")}</p>
            ) : isMember(profile) ? (
              <BookingForm tripId={j.id} items={items} remainingKg={j.remaining_kg} pricePerKg={j.price_per_kg} currency={j.currency} preselect={preselect} />
            ) : (
              <p className="text-ink-muted">{t("post.staff.body")}</p>
            )}
          </div>
          <p className="mt-5 flex gap-2 border-t border-line pt-4 text-sm text-ink-muted">
            <ShieldCheck aria-hidden className="h-5 w-5 shrink-0 text-success" />
            {t("journeys.detail.protected")}
          </p>
        </aside>
      </div>
    </section>
  );
}
