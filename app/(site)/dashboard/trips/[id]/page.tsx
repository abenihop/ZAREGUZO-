import { localizedMetadata } from "@/lib/i18n/metadata";
import { SenderStars } from "@/components/reviews/SenderRating";
import { PhotoGallery } from "@/components/photos/PhotoGallery";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { isMember } from "@/lib/auth/member";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatKg, formatMoney } from "@/lib/format";
import { cityName } from "@/components/journeys/JourneyCard";
import { OfferButton } from "@/components/match/OfferButton";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Parcels for your trip", robots: { index: false } }, "meta.titles.tripParcels");

/** "Traveller accepts an item": open parcels that fit one of the traveller's trips. */
export default async function TripParcelsPage({ params }: PageProps<"/dashboard/trips/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const user = await requireUser(`/dashboard/trips/${id}`);
  if (!isMember(user.profile)) notFound();
  const { t, locale } = await getTranslations();
  const supabase = await createClient();

  const { data: trip } = await supabase.from("trips").select("*").eq("id", id).eq("traveler_id", user.id).maybeSingle();
  if (!trip) notFound();
  const { data: parcels } = await supabase.rpc("open_items_for_trip", { p_trip_id: id });
  const verified = user.profile.kyc_status === "approved";

  return (
    <section className="container-page py-12 lg:py-16">
      <PageTrail back={"/dashboard#trips"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("crumbs.trips"), href: "/dashboard#trips" }, { label: t("tripParcels.title") }]} />
      <h1 className="h1-page mt-2">{t("tripParcels.title")}</h1>
      <p className="mt-1 text-ink-muted">
        {t("tripParcels.subtitle", {
          from: cityName(t, trip.departure_city),
          to: cityName(t, trip.destination_city),
          date: formatDate(trip.flight_date, locale),
          kg: formatKg(trip.remaining_kg),
        })}
      </p>
      {!verified && <p className="mt-4 rounded-lg border border-info/30 bg-info-bg px-4 py-3 text-sm font-medium text-info">{t("tripParcels.needsKyc")}</p>}

      {parcels && parcels.length > 0 ? (
        <ul className="mt-6 grid gap-4 lg:gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {parcels.map((p) => (
            <li key={p.item_id} className="card p-4 sm:p-6 flex flex-col bg-white">
              {p.photo_urls?.[0] && (
                <div className="mb-4">
                  <PhotoGallery urls={p.photo_urls} alt={p.description} variant="cover" />
                </div>
              )}
              <p className="line-clamp-3 font-bold">{p.description}</p>
              <p className="mt-2 text-sm text-ink-muted">
                {formatKg(p.weight_kg)} kg ·{" "}
                <Link href={`/senders/${p.sender_id}`} className="font-semibold text-brand-600 hover:underline">{t("tripParcels.from", { name: p.sender_name })}</Link>
                {p.preferred_date ? ` · ${t("tripParcels.neededBy", { date: formatDate(p.preferred_date, locale, false) })}` : ""}
              </p>
              <p className="mt-1 text-sm"><SenderStars t={t} avg={p.sender_avg_rating === null ? null : Number(p.sender_avg_rating)} count={Number(p.sender_review_count)} /></p>
              <div className="mt-auto pt-4">
                {verified && (
                  <OfferButton
                    tripId={trip.id}
                    itemId={p.item_id}
                    label={t("tripParcels.offer", { price: formatMoney(Math.round(Number(p.weight_kg) * Number(trip.price_per_kg) * 100) / 100, trip.currency, locale) })}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-card border border-dashed border-line p-8 text-center text-ink-muted">{t("tripParcels.none")}</p>
      )}
    </section>
  );
}
