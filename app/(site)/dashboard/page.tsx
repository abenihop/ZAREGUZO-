import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatKg, formatMoney } from "@/lib/format";
import { cityName } from "@/components/journeys/JourneyCard";
import type { ItemRow, TripRow } from "@/types/database";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

const STATUS_STYLE: Record<string, string> = {
  open: "badge-info",
  matched: "badge-warning",
  in_transit: "badge-warning",
  completed: "badge-success",
  delivered: "badge-success",
  cancelled: "badge-danger",
  disputed: "badge-danger",
};

/** First version of the dashboard. Step 4 adds matches, payments, chat and handovers. */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const [user, sp] = await Promise.all([requireUser("/dashboard"), searchParams]);
  const { t, locale } = await getTranslations();
  const p = user.profile;
  const isTraveler = p.role === "traveler";
  const supabase = await createClient();

  const [{ data: trips }, { data: items }] = await Promise.all([
    supabase.from("trips").select("*").eq("traveler_id", p.id).order("flight_date", { ascending: false }).limit(20),
    supabase.from("items").select("*").eq("sender_id", p.id).order("created_at", { ascending: false }).limit(20),
  ]);

  const kycTone = { not_submitted: "badge-warning", pending: "badge-info", approved: "badge-success", rejected: "badge-danger" }[p.kyc_status];
  const firstName = p.full_name.split(" ")[0] || p.email;

  return (
    <section className="container-page py-10 lg:py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t("dashboard.title", { name: firstName })}</h1>
          <p className="mt-1 text-ink-muted">{isTraveler ? t("dashboard.roleTraveler") : t("dashboard.roleSender")}</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="btn-secondary">
            {t("nav.logout")}
          </button>
        </form>
      </div>

      {sp.posted === "trip" && <p className="mt-6 rounded-lg border border-success/30 bg-success-bg px-4 py-3 font-medium text-success">{t("post.trip.success")}</p>}
      {sp.booked && <p className="mt-6 rounded-lg border border-success/30 bg-success-bg px-4 py-3 font-medium text-success">{t("dashboard.matchCreated")}</p>}

      {(isTraveler || p.kyc_status !== "not_submitted") && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-4">
          <span className={kycTone}>KYC</span>
          <p className="flex-1 text-sm font-medium">
            {t(`dashboard.kyc.${p.kyc_status}`, { reason: p.kyc_rejection_reason ?? "" })}
            {p.kyc_status !== "approved" && p.kyc_status !== "pending" && <span className="text-ink-muted"> {t("dashboard.kyc.comingSoon")}</span>}
          </p>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        {isTraveler ? (
          <Link href="/post/trip" className="btn-primary">
            {t("dashboard.postTrip")}
          </Link>
        ) : (
          <>
            <Link href="/post/item" className="btn-primary">
              {t("dashboard.postItem")}
            </Link>
            <Link href="/live-journeys" className="btn-secondary">
              {t("dashboard.findTraveller")}
            </Link>
          </>
        )}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {(isTraveler || (trips?.length ?? 0) > 0) && (
          <div>
            <h2 className="text-xl font-extrabold">{t("dashboard.myTrips")}</h2>
            {trips && trips.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {(trips as TripRow[]).map((trip) => (
                  <li key={trip.id} className="card bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold">
                        {cityName(t, trip.departure_city)} → {cityName(t, trip.destination_city)}
                      </p>
                      <span className={STATUS_STYLE[trip.status]}>{t(`dashboard.status.${trip.status}`)}</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">
                      {formatDate(trip.flight_date, locale)} · {t("dashboard.kgLeftOf", { left: formatKg(trip.remaining_kg), total: formatKg(trip.available_kg) })} ·{" "}
                      {t("journeys.card.perKg", { price: formatMoney(trip.price_per_kg, trip.currency, locale) })}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-card border border-dashed border-line p-6 text-center text-ink-muted">{t("dashboard.noTrips")}</p>
            )}
          </div>
        )}

        {(!isTraveler || (items?.length ?? 0) > 0) && (
          <div>
            <h2 className="text-xl font-extrabold">{t("dashboard.myItems")}</h2>
            {items && items.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {(items as ItemRow[]).map((item) => (
                  <li key={item.id} className="card bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="line-clamp-1 min-w-0 flex-1 font-bold">{item.description}</p>
                      <span className={STATUS_STYLE[item.status]}>{t(`dashboard.status.${item.status}`)}</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">
                      {formatKg(item.weight_kg)} kg → {cityName(t, item.destination_city)}
                      {item.preferred_date ? ` · ${t("dashboard.neededBy", { date: formatDate(item.preferred_date, locale, false) })}` : ""}
                    </p>
                    {item.status === "open" && (
                      <Link href={`/live-journeys?${new URLSearchParams({ to: item.destination_city, kg: String(item.weight_kg), item: item.id })}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
                        {t("dashboard.findTraveller")} →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-card border border-dashed border-line p-6 text-center text-ink-muted">{t("dashboard.noItems")}</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
