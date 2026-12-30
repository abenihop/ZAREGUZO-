import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getTranslations } from "@/lib/i18n/server";
import { TripForm } from "@/components/post/TripForm";
import type { TripRow } from "@/types/database";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Edit your trip", robots: { index: false } }, "meta.titles.editTrip");

const LIVE = ["pending_traveller_approval", "pending_payment", "paid_escrow", "handed_to_traveler", "in_transit", "disputed"] as const;

export default async function EditTripPage({ params }: PageProps<"/dashboard/trips/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/trips/${id}/edit`);
  const { t } = await getTranslations();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("trips").select("*").eq("id", id).eq("traveler_id", user.id).maybeSingle();
  if (!data) notFound();
  const trip = data as TripRow;
  const { count } = await supabase.from("matches").select("id", { count: "exact", head: true }).eq("trip_id", id).in("status", LIVE);
  const editable = trip.status === "open" || trip.status === "matched";

  return (
    <section className="container-page py-12 lg:py-16">
      <div className="mx-auto max-w-2xl">
        <PageTrail back={"/dashboard#trips"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("crumbs.trips"), href: "/dashboard#trips" }, { label: t("crumbs.editTrip") }]} />
        <h1 className="h1-page mt-2">{t("editPost.editTripTitle")}</h1>
        <p className="mt-2 text-ink-muted">{t("editPost.editTripSubtitle")}</p>
        <div className="mt-8 rounded-card border border-line bg-white p-5 sm:p-8">
          {editable ? (
            <TripForm defaults={{}} existing={trip} spaceOnly={trip.status !== "open" || (count ?? 0) > 0} />
          ) : (
            <p className="rounded-lg border border-info/30 bg-info-bg px-4 py-3 text-info">{t("editPost.notEditable")}</p>
          )}
        </div>
      </div>
    </section>
  );
}
