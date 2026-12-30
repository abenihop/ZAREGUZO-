import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { TripForm } from "@/components/post/TripForm";
import { StaffNotice } from "@/components/post/StaffNotice";
import { KycGate } from "@/components/post/KycGate";
import { isMember } from "@/lib/auth/member";

export const generateMetadata = localizedMetadata({ title: "Post your trip", robots: { index: false } }, "meta.titles.postTrip");

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 80) : undefined);

export default async function PostTripPage({ searchParams }: PageProps<"/post/trip">) {
  const sp = await searchParams;
  const user = await requireUser(`/post/trip?${new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string"))}`);
  const isStaff = !isMember(user.profile);
  const { t } = await getTranslations();
  const p = user.profile;

  return (
    <section className="container-page py-12 lg:py-16">
      <div className="mx-auto max-w-2xl">
        <h1 className="h1-page">{t("post.trip.title")}</h1>
        <p className="mt-2 text-ink-muted">{t("post.trip.subtitle")}</p>
        <div className="mt-6 rounded-card border border-line bg-white p-5 sm:p-8">
          {isStaff ? (
            <StaffNotice next="/post/trip" />
          ) : p.kyc_status !== "approved" ? (
            <KycGate t={t} kind="trip" profile={p} />
          ) : (
            <TripForm
              defaults={{ from: str(sp.from), to: str(sp.to), date: str(sp.date), kg: str(sp.kg) }}
            />
          )}
        </div>
      </div>
    </section>
  );
}
