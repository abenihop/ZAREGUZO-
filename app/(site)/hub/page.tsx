import { IdCard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getMatches } from "@/lib/matches";
import { formatDate, formatKg } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { HubHandoverForm } from "@/components/hub/HubHandoverForm";
import { cityName } from "@/components/journeys/JourneyCard";

export const metadata: Metadata = { title: "Hub handovers", robots: { index: false } };

/** "ZG-1A2B3C4D" → the range of booking ids it covers. */
function referenceRange(ref: string) {
  const hex = ref.replace(/^ZG-?/i, "").replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{8}$/.test(hex)) return null;
  return [`${hex}-0000-0000-0000-000000000000`, `${hex}-ffff-ffff-ffff-ffffffffffff`] as const;
}

export default async function HubPage({ searchParams }: PageProps<"/hub">) {
  const user = await requireRole(["hub_staff", "admin"], "/hub");
  const { t, locale } = await getTranslations();
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" ? sp.ref.trim().toUpperCase() : "";
  const supabase = await createClient();

  let hubsQuery = supabase.from("hubs").select("id, name, city").eq("status", "active").order("name");
  if (user.profile.role !== "admin") hubsQuery = hubsQuery.contains("staff_user_ids", [user.id]);
  const { data: hubs } = await hubsQuery;

  const range = ref ? referenceRange(ref) : null;
  let found: Awaited<ReturnType<typeof getMatches>>[number] | null = null;
  let many = false;
  if (range) {
    const { data } = await supabase.from("matches").select("id").gte("id", range[0]).lte("id", range[1]).limit(2);
    many = (data?.length ?? 0) > 1;
    if (data?.length === 1) [found] = await getMatches({ ids: [data[0].id], limit: 1 });
  }
  const recipient = found
    ? ((await supabase.rpc("get_match_recipient", { p_match: found.id })).data as { full_name: string } | null)
    : null;
  const type = found?.status === "paid_escrow" ? "drop_off" : found && ["handed_to_traveler", "in_transit"].includes(found.status) ? "collection" : null;

  return (
    <section className="container-page max-w-2xl py-10 lg:py-14">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t("hub.title")}</h1>
      <p className="mt-2 text-ink-muted">{t("hub.subtitle")}</p>
      <Link href="/hub/kyc" className="btn-secondary mt-4 w-full sm:w-auto">
        <IdCard aria-hidden className="h-5 w-5" strokeWidth={1.75} /> ID checks to review →
      </Link>

      {(hubs ?? []).length === 0 ? (
        <p className="mt-6 rounded-card border border-warning/30 bg-warning-bg p-4">{t("hub.noHubs")}</p>
      ) : (
        <>
          <form method="get" className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="ref" className="field-label">{t("hub.reference")}</label>
              <input id="ref" name="ref" defaultValue={ref} placeholder="ZG-1A2B3C4D" autoCapitalize="characters" className="field-input font-mono uppercase" />
            </div>
            <button type="submit" className="btn-primary w-full sm:w-auto">{t("hub.find")}</button>
          </form>

          {ref && !found && (
            <p className="mt-4 rounded-card border border-danger/30 bg-danger-bg p-4 text-danger">{many ? t("hub.ambiguous") : t("hub.notFound")}</p>
          )}

          {found && (
            <div className="mt-6 rounded-card border border-line bg-white p-4 sm:p-5">
              <p className="font-mono text-sm font-bold text-ink-muted">{ManualPaymentProvider.referenceFor(found.id)}</p>
              <h2 className="mt-1 text-xl font-extrabold">
                {found.trip ? `${cityName(t, found.trip.departure_city)} → ${cityName(t, found.trip.destination_city)}` : "—"}
              </h2>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div><dt className="text-ink-muted">{t("hub.item")}</dt><dd className="font-semibold">{found.item?.description ?? "—"} · {formatKg(found.agreed_weight_kg)} kg</dd></div>
                <div><dt className="text-ink-muted">{t("hub.flight")}</dt><dd>{found.trip ? formatDate(found.trip.flight_date, locale, false) : "—"}</dd></div>
                <div><dt className="text-ink-muted">{t("hub.sender")}</dt><dd>{found.senderName}</dd></div>
                <div><dt className="text-ink-muted">{t("hub.traveller")}</dt><dd>{found.travellerName}</dd></div>
                <div className="sm:col-span-2">
                  <dt className="text-ink-muted">{t("hub.recipient")}</dt>
                  <dd className="font-semibold">{recipient?.full_name ?? t("hub.recipientNone")}</dd>
                </div>
              </dl>
              <p className="mt-3"><span className="badge-info">{t(`match.status.${found.status}`)}</span></p>
              <div className="mt-5 border-t border-line pt-5">
                {type ? (
                  <>
                    <h3 className="mb-3 text-lg font-extrabold">{type === "drop_off" ? t("hub.dropOffTitle") : t("hub.collectionTitle")}</h3>
                    {type === "collection" && recipient && (
                      <p className="mb-3 rounded-lg bg-warning-bg px-3 py-2 font-medium text-warning">{t("hub.checkRecipientId", { name: recipient.full_name })}</p>
                    )}
                    <HubHandoverForm key={found.id + type} matchId={found.id} type={type} hubs={(hubs ?? []).map((h) => ({ id: h.id, name: `${h.name} · ${h.city}` }))} />
                  </>
                ) : (
                  <p className="text-ink-muted">{t("hub.nothingToDo")}</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
