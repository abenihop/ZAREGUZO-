import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CircleCheck, PackageCheck, Scissors } from "lucide-react";
import { requireUser, isAdminSession } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";
import { getMatch } from "@/lib/matches";
import { ManualPaymentProvider } from "@/lib/payments";
import { formatDate, formatKg } from "@/lib/format";
import { cityName } from "@/components/journeys/JourneyCard";
import { cityLabelKey } from "@/lib/site";
import { PrintButton } from "@/components/match/PrintButton";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Parcel label", robots: { index: false } }, "meta.titles.label");

const PAID = ["paid_escrow", "handed_to_traveler", "in_transit", "delivered", "disputed"];

/**
 * Printable parcel label (booking reference in large print, route, flight,
 * who collects) plus packing tips. Fixed label text is in English and
 * Amharic so the traveller and hub staff can read it either way. No phone
 * numbers or contents on the label: it is taped to the outside.
 */
export default async function ParcelLabelPage({ params }: PageProps<"/dashboard/matches/[id]/label">) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/matches/${id}/label`);
  const data = await getMatch(id);
  if (!data) notFound();
  const { match: m } = data;
  const isParty = user.id === m.sender_id || user.id === m.traveler_id;
  if (!isParty && !isAdminSession(user)) notFound();
  if (!PAID.includes(m.status)) redirect(`/dashboard/matches/${id}`);

  const { t, locale } = await getTranslations();
  const en = getMessages("en").packing.label;
  const am = getMessages("am").packing.label;
  const tips = getMessages(locale).packing;
  const supabase = await createClient();
  const { data: rec } = await supabase.rpc("get_match_recipient", { p_match: m.id });
  const recipient = (rec as { full_name?: string } | null)?.full_name ?? null;
  const { data: destHub } = m.trip
    ? await supabase.from("hubs").select("id").eq("status", "active").ilike("city", m.trip.destination_city).limit(1).maybeSingle()
    : { data: null };
  const ref = ManualPaymentProvider.referenceFor(m.id);
  const from = m.trip ? cityName(t, m.trip.departure_city) : "";
  const to = m.trip ? cityName(t, m.trip.destination_city) : "";
  const amCities = getMessages("am").cities as Record<string, string>;
  const amCity = (c: string) => {
    const k = cityLabelKey(c);
    return (k && amCities[k.replace(/^cities\./, "")]) || c;
  };
  const both = (k: keyof typeof en) => (
    <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
      {en[k]} · <span className="normal-case tracking-normal">{am[k]}</span>
    </span>
  );

  return (
    <section className="container-page py-8 print:max-w-none print:p-0 lg:py-12">
      <div className="print:hidden">
        <PageTrail back={`/dashboard/matches/${m.id}`} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: ref, href: `/dashboard/matches/${m.id}` }, { label: t("crumbs.packing") }]} />
        <h1 className="h2-section mt-2">{t("packing.title")}</h1>
        <p className="mt-2 max-w-2xl text-ink-muted">{t("packing.intro")}</p>
        <div className="mt-4">
          <PrintButton label={t("packing.print")} />
        </div>
      </div>

      {/* The label */}
      <div className="mt-6 max-w-xl print:mt-0">
        <p className="mb-1 flex items-center gap-1.5 text-xs text-ink-muted">
          <Scissors aria-hidden className="h-4 w-4" />
        </p>
        <article className="rounded-xl border-2 border-dashed border-ink p-5 sm:p-6" data-testid="parcel-label">
          <div className="flex items-center justify-between gap-3">
            <span className="text-lg font-extrabold">Zareguzo</span>
            <span className="text-xs text-ink-muted">zareguzo.site</span>
          </div>
          <div className="mt-4">
            {both("reference")}
            <p className="font-mono text-4xl font-extrabold tracking-wider sm:text-5xl" data-testid="label-ref">
              {ref}
            </p>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
            <div className="col-span-2">
              <dt>{both("route")}</dt>
              <dd className="text-xl font-bold">
                {from} → {to}
              </dd>
            </div>
            {m.trip && (
              <div>
                <dt>{both("flight")}</dt>
                <dd className="font-bold">{formatDate(m.trip.flight_date, "en")}</dd>
              </div>
            )}
            <div>
              <dt>{both("weight")}</dt>
              <dd className="font-bold">{formatKg(m.agreed_weight_kg)} kg</dd>
            </div>
            <div className="col-span-2">
              <dt>{both("to")}</dt>
              <dd className="text-xl font-bold" data-testid="label-recipient">
                {recipient ? `${recipient} · ${to}` : <span className="block border-b border-ink pb-1 text-sm font-normal text-ink-muted">{en.toBlank}</span>}
              </dd>
            </div>
            <div className="col-span-2">
              <dt>{both("from")}</dt>
              <dd className="font-bold">{m.senderName}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm font-semibold" data-testid="label-handover">
            {en.direct}
            <span className="block font-normal text-ink-muted">{am.direct}</span>
            {destHub && (
              <>
                <span className="mt-1 block">{en.hubCollect.replace("{city}", m.trip?.destination_city ?? "")}</span>
                <span className="block font-normal text-ink-muted">{am.hubCollect.replace("{city}", amCity(m.trip?.destination_city ?? ""))}</span>
              </>
            )}
          </p>
          <p className="mt-5 rounded-lg bg-ink px-4 py-3 text-center font-extrabold text-white print:border-2 print:border-ink print:bg-white print:text-ink">
            DO NOT OPEN · Contents checked at handover
            <span className="mt-0.5 block font-bold">አይክፈቱ · ይዘቱ በርክክብ ጊዜ ተፈትሿል</span>
          </p>
        </article>
      </div>

      {/* Tips */}
      <div className="mt-10 grid gap-8 print:mt-5 print:grid-cols-[3fr_2fr] print:gap-6 lg:grid-cols-[3fr_2fr]">
        <div>
          <h2 className="h3-card flex items-center gap-2">
            <PackageCheck aria-hidden className="h-6 w-6 text-brand-600" /> {tips.tipsTitle}
          </h2>
          <ul className="mt-4 space-y-3 print:mt-2 print:space-y-1 print:text-xs" data-testid="packing-tips">
            {tips.tips.map((tip) => (
              <li key={tip} className="flex gap-3">
                <CircleCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
          <Link href="/trust-safety#prohibited-items" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline print:hidden">
            {tips.prohibitedLink} →
          </Link>
        </div>
        <div className="print:break-inside-avoid">
          <h2 className="h3-card">{tips.handoverTitle}</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 print:mt-2 print:space-y-1 print:text-xs">
            {tips.handover.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
