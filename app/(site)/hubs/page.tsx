import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import { Clock, Handshake, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { PageHero, Section } from "@/components/content/Page";
import { cityName } from "@/components/journeys/JourneyCard";

export const generateMetadata = localizedMetadata(withShare("/hubs", {
  title: "Zareguzo hubs",
  description: "Where recipients collect parcels: the Zareguzo hub in Addis Ababa. Senders hand parcels directly to their verified traveller.",
  alternates: { canonical: "/hubs" },
}), "meta.titles.hubs");

export const revalidate = 300;

/** Phase 1: only active hubs are listed (the Addis Ababa collection hub). */
export default async function HubsPage() {
  const { t } = await getTranslations();
  const supabase = await createClient();
  const { data } = await supabase
    .from("hubs")
    .select("id, name, city, country, address, contact_phone, opening_hours")
    .eq("status", "active")
    .order("city");
  const hubs = data ?? [];

  return (
    <>
      <PageHero pill={t("hubs.pill")} title={t("hubs.title")} intro={t("hubs.intro")} />
      <Section title={t("hubs.collectTitle")} intro={t("hubs.collectIntro")} icon={MapPin}>
        {hubs.length === 0 ? (
          <p className="text-ink-muted">{t("hubs.none")}</p>
        ) : (
          <ul className="grid gap-4 lg:gap-6 md:grid-cols-2" data-testid="hub-list">
            {hubs.map((h) => (
              <li key={h.id} className="card p-4 sm:p-6">
                <p className="badge-success">{t("hubs.open")}</p>
                <h3 className="h3-card mt-3">{h.name}</h3>
                <p className="text-ink-muted">
                  {cityName(t, h.city)} · {h.country}
                </p>
                <ul className="mt-4 space-y-2 text-sm">
                  {h.address && (
                    <li className="flex gap-2">
                      <MapPin aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" strokeWidth={1.75} />
                      <span>{h.address}</span>
                    </li>
                  )}
                  {h.opening_hours && (
                    <li className="flex gap-2">
                      <Clock aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" strokeWidth={1.75} />
                      <span>{h.opening_hours}</span>
                    </li>
                  )}
                  {h.contact_phone && (
                    <li className="flex gap-2">
                      <Phone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" strokeWidth={1.75} />
                      <a href={`tel:${h.contact_phone.replace(/\s/g, "")}`} className="font-semibold text-brand-600 hover:underline">
                        {h.contact_phone}
                      </a>
                    </li>
                  )}
                </ul>
                {h.address && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${h.address}, ${h.city}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary mt-4 w-full sm:w-auto"
                  >
                    {t("hubs.map")}
                  </a>
                )}
                <p className="mt-4 rounded-lg bg-surface px-3 py-2 text-sm">{t("hubs.bring")}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={t("hubs.originTitle")} icon={Handshake}>
        <p className="max-w-2xl text-ink-muted">{t("hubs.originBody")}</p>
        <p className="mt-4 inline-flex rounded-full bg-warning-bg px-3 py-1.5 text-sm font-semibold text-warning">{t("hubs.originSoon")}</p>
      </Section>
    </>
  );
}
