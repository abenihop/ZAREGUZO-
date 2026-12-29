import { cookies } from "next/headers";
import { OnboardingCard, ONBOARDING_COOKIE } from "@/components/onboarding/OnboardingCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { NextActionBanner } from "@/components/dashboard/NextActionBanner";
import { nextAction } from "@/lib/dashboard/next-action";
import { SenderStars } from "@/components/reviews/SenderRating";
import { CancelPostButton } from "@/components/post/CancelPostButton";
import { PhotoGallery } from "@/components/photos/PhotoGallery";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Package, Plane, RotateCcw, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getMatches, type MatchView } from "@/lib/matches";
import { formatDate, formatKg, formatMoney, todayIso } from "@/lib/format";
import type { Translator } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";
import type { CurrencyCode, ItemRow, TripRow } from "@/types/database";
import { cityName } from "@/components/journeys/JourneyCard";
import { InviteCard } from "@/components/referrals/InviteCard";
import { publicEnv } from "@/lib/env";
import { isMember as memberAccount } from "@/lib/auth/member";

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
const MATCH_STYLE: Record<string, string> = {
  pending_payment: "badge-warning",
  paid_escrow: "badge-info",
  handed_to_traveler: "badge-info",
  in_transit: "badge-info",
  delivered: "badge-success",
  disputed: "badge-danger",
  cancelled: "badge-danger",
  refunded: "badge-danger",
};
const ACTIVE = ["paid_escrow", "handed_to_traveler", "in_transit", "disputed"];
const DONE = ["delivered", "cancelled", "refunded"];

/** Sums amounts per currency, e.g. "£40 · US$120". */
function totals(rows: { amount: number; currency: CurrencyCode }[], locale: Locale) {
  const by = new Map<CurrencyCode, number>();
  rows.forEach((r) => by.set(r.currency, (by.get(r.currency) ?? 0) + Number(r.amount)));
  if (by.size === 0) return formatMoney(0, "GBP", locale);
  return [...by].map(([c, n]) => formatMoney(Math.round(n * 100) / 100, c, locale)).join(" · ");
}

function Section({ id, title, hint, children }: { id?: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="min-w-0 scroll-mt-24">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-ink-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-card border border-dashed border-line p-6 text-center text-ink-muted">{children}</p>
);

function SidePrompt({ text, href, cta, icon, testId }: { text: string; href: string; cta: string; icon: "plane" | "package"; testId: string }) {
  const Icon = icon === "plane" ? Plane : Package;
  return (
    <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5 sm:flex-row sm:items-center lg:col-span-2" data-testid={testId}>
      <Icon aria-hidden className="h-6 w-6 shrink-0 text-brand-500" strokeWidth={1.75} />
      <p className="min-w-0 flex-1 font-medium">{text}</p>
      <Link href={href} className="btn-secondary w-full sm:w-auto">{cta}</Link>
    </div>
  );
}

function MatchRowCard({ m, t, locale, role }: { m: MatchView; t: Translator; locale: Locale; role: "sender" | "traveler" }) {
  const who = role === "sender" ? m.travellerName : m.senderName;
  const needsPay = role === "sender" && m.status === "pending_payment";
  return (
    <li>
      <Link href={`/dashboard/matches/${m.id}`} className="card flex items-center gap-3 bg-white p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold">
              {m.trip ? `${cityName(t, m.trip.departure_city)} → ${cityName(t, m.trip.destination_city)}` : "—"}
            </p>
            <span className={MATCH_STYLE[m.status]}>{t(`match.status.${m.status}`)}</span>
          </div>
          <p className="mt-1 line-clamp-1 text-sm text-ink-muted">
            {m.item?.description} · {formatKg(m.agreed_weight_kg)} kg · {formatMoney(m.agreed_price, m.currency, locale)} · {who}
            {m.trip ? ` · ${formatDate(m.trip.flight_date, locale, false)}` : ""}
          </p>
          {role === "traveler" && (
            <p className="mt-1 text-sm">
              <SenderStars t={t} avg={m.senderRating.avg} count={m.senderRating.count} />
            </p>
          )}
        </div>
        {needsPay ? (
          <span className="btn-primary shrink-0 px-4 text-sm">{t("dashboard.payNow")}</span>
        ) : (
          <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-muted" />
        )}
      </Link>
      {role === "sender" && m.status === "delivered" && (
        <Link href={`/post/item?again=${m.id}`} data-testid="send-again" className="mt-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold text-brand-600 hover:underline">
          <RotateCcw aria-hidden className="h-4 w-4" /> {t("sendAgain.button")}
        </Link>
      )}
    </li>
  );
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const [user, sp] = await Promise.all([requireUser("/dashboard"), searchParams]);
  const { t, locale } = await getTranslations();
  const p = user.profile;
  if (p.role === "hub_staff") redirect("/hub");
  const member = memberAccount(p);
  // One account for both: the signup choice only decides which side comes first.
  const travelFirst = p.role === "traveler";
  const supabase = await createClient();

  const [{ data: trips }, { data: items }, allMatches, { data: payout }, { data: payoutsMade }] = await Promise.all([
    supabase.from("trips").select("*").eq("traveler_id", p.id).order("flight_date", { ascending: false }).limit(20),
    supabase.from("items").select("*").eq("sender_id", p.id).order("created_at", { ascending: false }).limit(20),
    getMatches({ limit: 100 }),
    member ? supabase.from("payout_details").select("method, currency").eq("user_id", p.id).maybeSingle() : Promise.resolve({ data: null }),
    member
      ? supabase.from("payouts").select("payment_id, paid_on, method, reference, amount, currency").eq("traveller_id", p.id).order("paid_on", { ascending: false }).limit(200)
      : Promise.resolve({ data: [] as { payment_id: string; paid_on: string; method: string; reference: string; amount: number; currency: CurrencyCode }[] }),
  ]);
  const payoutByPayment = new Map((payoutsMade ?? []).map((po) => [po.payment_id, po]));
  const [{ data: refCode }, { data: refStats }] = member
    ? await Promise.all([supabase.rpc("my_referral_code"), supabase.rpc("my_referral_stats")])
    : [{ data: null }, { data: null }];
  const rs = (refStats ?? {}) as { joined?: number; verified?: number; booked?: number };
  // Admins can read every booking; the dashboard shows only their own.
  const mine = allMatches.filter((m) => m.sender_id === p.id || m.traveler_id === p.id);
  const liveTrips = new Set(mine.filter((m) => ["pending_payment", "paid_escrow", "handed_to_traveler", "in_transit", "disputed"].includes(m.status)).map((m) => m.trip_id));
  const asTraveller = mine.filter((m) => m.traveler_id === p.id);
  const asSender = mine.filter((m) => m.sender_id === p.id);
  const travels = member && (travelFirst || (trips ?? []).length > 0 || asTraveller.length > 0);
  const sends = member && (!travelFirst || (items ?? []).length > 0 || asSender.length > 0);

  const kycTone = { not_submitted: "badge-warning", pending: "badge-info", approved: "badge-success", rejected: "badge-danger" }[p.kyc_status];
  const firstName = p.full_name.split(" ")[0] || p.email;
  const today = todayIso();
  const onboardingHidden = (await cookies()).get(ONBOARDING_COOKIE)?.value === "1";

  const travellerStats = [
        {
          label: t("dashboard.stats.inEscrow"),
          value: totals(
            asTraveller.filter((m) => m.payment?.status === "held_in_escrow").map((m) => ({ amount: Number(m.payment!.amount) - Number(m.payment!.platform_fee), currency: m.currency })),
            locale,
          ),
        },
        {
          label: t("dashboard.stats.released"),
          value: totals(
            asTraveller
              .filter((m) => m.payment?.status === "released" && !payoutByPayment.has(m.payment.id))
              .map((m) => ({ amount: Number(m.payment!.amount) - Number(m.payment!.platform_fee), currency: m.currency })),
            locale,
          ),
        },
        {
          label: t("dashboard.stats.paidOut"),
          value: totals((payoutsMade ?? []).map((po) => ({ amount: Number(po.amount), currency: po.currency })), locale),
        },
        { label: t("dashboard.stats.active"), value: String(asTraveller.filter((m) => ACTIVE.includes(m.status)).length) },
      ];
  const senderStats = [
        { label: t("dashboard.stats.toPay"), value: String(asSender.filter((m) => m.status === "pending_payment").length) },
        { label: t("dashboard.stats.active"), value: String(asSender.filter((m) => ACTIVE.includes(m.status)).length) },
        {
          label: t("dashboard.stats.inEscrow"),
          value: totals(asSender.filter((m) => m.payment?.status === "held_in_escrow").map((m) => ({ amount: m.payment!.amount, currency: m.currency })), locale),
        },
      ];
  const statGroups = [
    ...(sends ? [{ key: "sending", stats: senderStats }] : []),
    ...(travels ? [{ key: "travelling", stats: travellerStats }] : []),
  ];
  if (travelFirst) statGroups.reverse();

  return (
    <section className="container-page py-10 lg:py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t("dashboard.title", { name: firstName })}</h1>
          <p className="mt-1 text-ink-muted">{member ? t("dashboard.roleBoth") : null}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/dashboard/profile" className="btn-secondary gap-2" data-testid="profile-link">
            {user.profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- the member's own small photo
              <img src={user.profile.avatar_url} alt="" className="h-6 w-6 rounded-full object-cover" />
            ) : (
              <UserRound aria-hidden className="h-4 w-4" />
            )}
            {t("profile.dashboardLink")}
          </Link>
          <form action={signOut}>
            <button type="submit" className="btn-secondary">
              {t("nav.logout")}
            </button>
          </form>
        </div>
      </div>

      {(sp.updated === "item" || sp.updated === "trip") && (
        <p className="mt-6 rounded-lg border border-success/30 bg-success-bg px-4 py-3 font-medium text-success">{t(sp.updated === "item" ? "editPost.updatedItem" : "editPost.updatedTrip")}</p>
      )}
      {sp.posted === "trip" && <p className="mt-6 rounded-lg border border-success/30 bg-success-bg px-4 py-3 font-medium text-success">{t("post.trip.success")}</p>}

      {member && !onboardingHidden && (
        <OnboardingCard
          t={t}
          role={travelFirst ? "traveler" : "sender"}
          kycApproved={p.kyc_status === "approved"}
          posted={(trips ?? []).length > 0 || (items ?? []).length > 0}
          delivered={mine.some((m) => m.status === "delivered")}
        />
      )}
      {member && (
        <NextActionBanner
          action={nextAction({ role: travelFirst ? "traveler" : "sender", asSender, asTraveller, kycApproved: p.kyc_status === "approved", today })}
          role={travelFirst ? "traveler" : "sender"}
        />
      )}

      {p.role === "admin" && (
        <Link href="/admin" className="btn-primary mt-6 w-full sm:w-auto">
          Open admin →
        </Link>
      )}

      {member && (travels || p.kyc_status !== "not_submitted") && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-4">
          <span className={kycTone}>KYC</span>
          <p className="flex-1 text-sm font-medium">
            {t(`dashboard.kyc.${p.kyc_status}`, { reason: p.kyc_rejection_reason ?? "" })}
          </p>
          {p.kyc_status !== "approved" && p.kyc_status !== "pending" && (
            <Link href="/dashboard/kyc" className="btn-primary w-full px-4 text-sm sm:w-auto">
              {t("dashboard.kyc.verifyNow")}
            </Link>
          )}
          {p.kyc_status === "approved" && travels && (!p.visa_status_confirmed || !p.route_document_valid_confirmed) && (
            <Link href="/dashboard/kyc" className="text-sm font-semibold text-brand-600">
              {t("dashboard.kyc.confirmDocs")}
            </Link>
          )}
        </div>
      )}

      {travels && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-4">
          <span className={payout ? "badge-success" : "badge-warning"}>{t("payout.badge")}</span>
          <p className="min-w-0 flex-1 text-sm font-medium">
            {payout
              ? t("payout.current", { method: t(`match.payment.methods.${payout.method as "bank_transfer"}`), currency: payout.currency })
              : t("payout.missing")}
          </p>
          <Link href="/dashboard/payout" className={payout ? "inline-flex min-h-11 items-center text-sm font-semibold text-brand-600" : "btn-primary w-full px-4 text-sm sm:w-auto"}>
            {payout ? t("payout.edit") : t("payout.add")}
          </Link>
        </div>
      )}

      {statGroups.map((g) => (
        <div key={g.key} className="mt-6" data-testid={`stats-${g.key}`}>
          {statGroups.length > 1 && <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-muted">{t(g.key === "sending" ? "dashboard.sending" : "dashboard.travelling")}</h2>}
          <dl className={`grid gap-3 ${g.stats.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
            {g.stats.map((st) => (
              <div key={st.label} className="rounded-card border border-line bg-white p-4">
                <dt className="text-sm text-ink-muted">{st.label}</dt>
                <dd className="mt-1 text-2xl font-extrabold">{st.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}

      {member && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row" data-testid="dashboard-actions">
          <Link href="/post/item" className={`${travelFirst ? "btn-secondary sm:order-2" : "btn-primary"} gap-2`}>
            <Package aria-hidden className="h-5 w-5" /> {t("dashboard.postItem")}
          </Link>
          <Link href="/post/trip" className={`${travelFirst ? "btn-primary sm:order-1" : "btn-secondary"} gap-2`}>
            <Plane aria-hidden className="h-5 w-5" /> {t("dashboard.postTrip")}
          </Link>
          <Link href="/live-journeys" className="btn-secondary sm:order-3">
            {t("dashboard.findTraveller")}
          </Link>
        </div>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        {(travelFirst ? (["travelling", "sending"] as const) : (["sending", "travelling"] as const)).map((side) =>
          side === "travelling" ? (
            travels ? (
              <div key={side} className="contents" data-testid="side-travelling">
                {sends && <h2 className="-mb-6 text-sm font-bold uppercase tracking-wide text-ink-muted lg:col-span-2">{t("dashboard.travelling")}</h2>}
            <Section id="requests" title={t("dashboard.requests")} hint={t("dashboard.requestsHint")}>
              {asTraveller.some((m) => m.status === "pending_payment") ? (
                <ul className="space-y-3">
                  {asTraveller.filter((m) => m.status === "pending_payment").map((m) => (
                    <MatchRowCard key={m.id} m={m} t={t} locale={locale} role="traveler" />
                  ))}
                </ul>
              ) : (
                <Empty>{t("dashboard.noRequests")}</Empty>
              )}
            </Section>
            <Section id="bookings" title={t("dashboard.deliveries")}>
              {asTraveller.some((m) => ACTIVE.includes(m.status)) ? (
                <ul className="space-y-3">
                  {asTraveller.filter((m) => ACTIVE.includes(m.status)).map((m) => (
                    <MatchRowCard key={m.id} m={m} t={t} locale={locale} role="traveler" />
                  ))}
                </ul>
              ) : (
                <Empty>{t("dashboard.noDeliveries")}</Empty>
              )}
            </Section>
            <Section title={t("dashboard.myTrips")}>
              {trips && trips.length > 0 ? (
                <ul className="space-y-3">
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
                      <div className="mt-2 flex flex-wrap items-center gap-x-5">
                        {trip.status === "open" && trip.flight_date >= today && Number(trip.remaining_kg) > 0 && (
                          <Link href={`/dashboard/trips/${trip.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
                            {t("dashboard.parcelsForTrip")}
                          </Link>
                        )}
                        {(trip.status === "open" || trip.status === "matched") && trip.flight_date >= today && (
                          <Link href={`/dashboard/trips/${trip.id}/edit`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
                            {t("editPost.edit")}
                          </Link>
                        )}
                        {(trip.status === "open" || trip.status === "matched") && !liveTrips.has(trip.id) && <CancelPostButton kind="trip" id={trip.id} />}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={Plane} title={t("empty.myTrips.title")} body={t("empty.myTrips.subtitle")} cta={{ href: "/post/trip", label: t("empty.myTrips.cta") }} />
              )}
            </Section>
            <Section title={t("payout.sent.earningsTitle")} hint={t("payout.sent.earningsHint")}>
              {asTraveller.some((m) => m.payment?.status === "released") ? (
                <ul id="earnings" className="space-y-3">
                  {asTraveller
                    .filter((m) => m.payment?.status === "released")
                    .sort((a, b) => (b.payment!.released_at ?? "").localeCompare(a.payment!.released_at ?? ""))
                    .slice(0, 20)
                    .map((m) => {
                      const po = payoutByPayment.get(m.payment!.id);
                      const share = Number(m.payment!.amount) - Number(m.payment!.platform_fee);
                      return (
                        <li key={m.id}>
                          <Link href={`/dashboard/matches/${m.id}`} className="card flex items-center gap-3 bg-white p-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-bold">{formatMoney(po ? Number(po.amount) : share, m.currency, locale)}</p>
                                <span className={po ? "badge-success" : "badge-info"}>{po ? t("payout.sent.statusPaid") : t("payout.sent.statusPending")}</span>
                              </div>
                              <p className="mt-1 text-sm text-ink-muted">
                                {m.trip ? `${cityName(t, m.trip.departure_city)} → ${cityName(t, m.trip.destination_city)} · ` : ""}
                                {po
                                  ? t("payout.sent.paidLine", { date: formatDate(po.paid_on, locale), method: t(`payout.sent.methods.${po.method as "other"}`), ref: po.reference })
                                  : t("payout.sent.pendingLine", { date: m.payment!.released_at ? formatDate(m.payment!.released_at, locale) : "" })}
                              </p>
                            </div>
                            <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-muted" />
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              ) : (
                <Empty>{t("payout.sent.noEarnings")}</Empty>
              )}
            </Section>
              </div>
            ) : member ? (
              <SidePrompt key={side} testId="prompt-travel" text={t("dashboard.travelPrompt")} href="/post/trip" cta={t("dashboard.postTrip")} icon="plane" />
            ) : null
          ) : sends ? (
            <div key={side} className="contents" data-testid="side-sending">
              {travels && <h2 className="-mb-6 text-sm font-bold uppercase tracking-wide text-ink-muted lg:col-span-2">{t("dashboard.sending")}</h2>}
            <Section id="bookings" title={t("dashboard.myBookings")}>
              {asSender.some((m) => !DONE.includes(m.status)) ? (
                <ul className="space-y-3">
                  {asSender.filter((m) => !DONE.includes(m.status)).map((m) => (
                    <MatchRowCard key={m.id} m={m} t={t} locale={locale} role="sender" />
                  ))}
                </ul>
              ) : (
                <Empty>{t("dashboard.noBookings")}</Empty>
              )}
            </Section>
            <Section title={t("dashboard.myItems")}>
              {items && items.length > 0 ? (
                <ul className="space-y-3">
                  {(items as ItemRow[]).map((item) => (
                    <li key={item.id} className="card bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="line-clamp-1 min-w-0 flex-1 font-bold">{item.description}</p>
                        <span className={STATUS_STYLE[item.status]}>{t(`dashboard.status.${item.status}`)}</span>
                      </div>
                      {item.photo_urls?.length > 0 && (
                        <div className="mt-3">
                          <PhotoGallery urls={item.photo_urls} alt={item.description} variant="strip" />
                        </div>
                      )}
                      <p className="mt-1 text-sm text-ink-muted">
                        {formatKg(item.weight_kg)} kg · {item.departure_city ? `${cityName(t, item.departure_city)} → ` : "→ "}{cityName(t, item.destination_city)}
                        {item.preferred_date ? ` · ${t("dashboard.neededBy", { date: formatDate(item.preferred_date, locale, false) })}` : ""}
                      </p>
                      {item.status === "open" && (
                        <div className="mt-2 flex flex-wrap items-center gap-x-5">
                          <Link
                            href={`/live-journeys?${new URLSearchParams({ ...(item.departure_city && { from: item.departure_city }), to: item.destination_city, kg: String(item.weight_kg), item: item.id })}`}
                            className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline"
                          >
                            {t("dashboard.findTraveller")} →
                          </Link>
                          <Link href={`/dashboard/items/${item.id}/edit`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
                            {t("editPost.edit")}
                          </Link>
                          <CancelPostButton kind="item" id={item.id} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={Package} title={t("empty.myItems.title")} body={t("empty.myItems.subtitle")} cta={{ href: "/post/item", label: t("empty.myItems.cta") }} />
              )}
            </Section>
            </div>
          ) : member ? (
            <SidePrompt key={side} testId="prompt-send" text={t("dashboard.sendPrompt")} href="/post/item" cta={t("dashboard.postItem")} icon="package" />
          ) : null,
        )}

        {mine.some((m) => DONE.includes(m.status)) && (
          <Section title={t("dashboard.history")}>
            <ul className="space-y-3">
              {mine.filter((m) => DONE.includes(m.status)).map((m) => (
                <MatchRowCard key={m.id} m={m} t={t} locale={locale} role={m.sender_id === p.id ? "sender" : "traveler"} />
              ))}
            </ul>
          </Section>
        )}
      </div>

      <p className="mt-8 flex flex-col gap-1 rounded-card border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <span>{t("alerts.dashboardLine")}</span>
        <Link href="/dashboard/alerts" className="inline-flex min-h-11 items-center font-semibold text-brand-600">{t("alerts.dashboardLink")} →</Link>
      </p>
      <p className="mt-3 flex flex-col gap-1 rounded-card border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <span>{t("account.dashboardLine")}</span>
        <Link href="/dashboard/support" className="inline-flex min-h-11 items-center font-semibold text-brand-600">{t("support.dashboardLink")} →</Link>
        <Link href="/dashboard/account" className="inline-flex min-h-11 items-center font-semibold text-brand-600">{t("account.dashboardLink")} →</Link>
      </p>
      <p className="mt-3 flex flex-col gap-1 rounded-card border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <span>{t("emailSettings.dashboardLine")}</span>
        <Link href="/dashboard/emails" className="inline-flex min-h-11 items-center font-semibold text-brand-600">{t("emailSettings.dashboardLink")} →</Link>
        <Link href="/dashboard/saved" className="inline-flex min-h-11 items-center font-semibold text-brand-600">{t("saved.dashboardLink")} →</Link>
        <Link href="/dashboard/emails#texts" className="inline-flex min-h-11 items-center font-semibold text-brand-600">{t("textSettings.dashboardLink")} →</Link>
      </p>

      {refCode && (
        <InviteCard
          link={`${publicEnv.appUrl()}/join/${refCode}`}
          stats={{ joined: Number(rs.joined ?? 0), verified: Number(rs.verified ?? 0), booked: Number(rs.booked ?? 0) }}
        />
      )}
    </section>
  );
}
