import { localizedMetadata } from "@/lib/i18n/metadata";
import { CheckCircle2, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PhotoGallery } from "@/components/photos/PhotoGallery";
import { RecipientPhotoUpload } from "@/components/track/RecipientPhotoUpload";
import { getTranslations } from "@/lib/i18n/server";
import { cityName } from "@/components/journeys/JourneyCard";
import { formatDate, nowMs } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";

export const generateMetadata = localizedMetadata({ title: "Track your parcel", robots: { index: false, follow: false }, referrer: "no-referrer" }, "meta.titles.track");
export const dynamic = "force-dynamic";

type Tracking = {
  match_id: string;
  status: string;
  recipient: string;
  sender: string;
  traveller: string;
  from: string;
  to: string;
  flight_date: string;
  dropped_off_at: string | null;
  collected_at: string | null;
  collection_code: string | null;
  photo_paths: string[];
};

export default async function TrackPage({ params }: PageProps<"/track/[token]">) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("recipient_tracking", { p_token: token });
  const d = data as Tracking | null;
  if (!d) notFound();
  const { t, locale } = await getTranslations();
  const photos = d.photo_paths ?? [];
  // The token was checked by recipient_tracking, so the server signs these links.
  const signed = photos.length ? (await createAdminClient().storage.from("handover-photos").createSignedUrls(photos, 600)).data ?? [] : [];
  const photoUrls = signed.map((s) => s.signedUrl).filter((u): u is string => Boolean(u));
  const canAddPhoto = Boolean(d.collected_at) && photos.length < 3 && nowMs() - new Date(d.collected_at!).getTime() < 7 * 86_400_000;
  const cancelled = d.status === "cancelled" || d.status === "refunded";
  const steps = [
    { label: t("track.steps.booked"), done: true, when: null },
    { label: t("track.steps.paid"), done: !["pending_traveller_approval", "pending_payment", "cancelled", "refunded"].includes(d.status), when: null },
    { label: t("track.steps.withTraveller"), done: Boolean(d.dropped_off_at), when: d.dropped_off_at },
    { label: t("track.steps.flight", { date: formatDate(d.flight_date, locale, false) }), done: ["in_transit", "delivered"].includes(d.status) || Boolean(d.collected_at), when: null },
    { label: t("track.steps.collected"), done: Boolean(d.collected_at), when: d.collected_at },
  ];

  return (
    <section className="container-page max-w-2xl py-12 lg:py-16">
      <p className="font-mono text-sm font-bold text-ink-muted">{ManualPaymentProvider.referenceFor(d.match_id)}</p>
      <h1 className="h1-page mt-1">{t("track.title", { name: d.recipient })}</h1>
      <p className="mt-2 text-lg text-ink-muted">
        {t("track.subtitle", { sender: d.sender, traveller: d.traveller })}
      </p>
      <p className="mt-2 text-lg font-bold">
        {cityName(t, d.from)} <span className="text-accent-500">→</span> {cityName(t, d.to)}
      </p>

      {cancelled ? (
        <p className="mt-6 rounded-card border border-danger/30 bg-danger-bg p-4 font-medium text-danger">{t("track.cancelled")}</p>
      ) : (
        <ol className="mt-6 space-y-3">
          {steps.map((s) => (
            <li key={s.label} className={`flex items-start gap-3 rounded-card border p-4 ${s.done ? "border-success/30 bg-success-bg" : "border-line bg-surface"}`}>
              {s.done ? <CheckCircle2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-success" strokeWidth={2} /> : <Clock aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" strokeWidth={1.75} />}
              <span>
                <span className="font-semibold">{s.label}</span>
                {s.when && <span className="block text-sm text-ink-muted">{formatDate(s.when, locale)}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}

      {d.collection_code && (
        <div className="mt-6 rounded-card border border-brand-500/30 bg-brand-50 p-5">
          <p className="text-sm font-semibold text-ink-muted">{t("track.codeLabel")}</p>
          <p className="mt-1 font-mono text-4xl font-extrabold tracking-[0.3em]">{d.collection_code}</p>
          <p className="mt-3">{t("track.codeHint")}</p>
          <p className="mt-2 text-sm font-semibold text-danger">{t("track.codeWarning")}</p>
        </div>
      )}

      {photoUrls.length > 0 && (
        <div className="mt-6">
          <h2 className="h3-card">{t("track.photosTitle")}</h2>
          <div className="mt-3">
            <PhotoGallery urls={photoUrls} alt={t("track.photosTitle")} unoptimized coverBadge={false} />
          </div>
        </div>
      )}
      {canAddPhoto && <RecipientPhotoUpload token={token} count={photos.length} />}

      <p className="mt-8 text-sm text-ink-muted">
        {t("track.help")} <Link href="/help" className="font-semibold text-brand-600">{t("track.helpLink")}</Link>
      </p>
    </section>
  );
}
