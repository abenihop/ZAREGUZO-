import { localizedMetadata } from "@/lib/i18n/metadata";
import { RotateCcw } from "lucide-react";
import { markChatNotificationsRead } from "@/lib/notifications/read";
import { BookingActionBar } from "@/components/match/BookingActionBar";
import type { Metadata } from "next";
import { PhotoGallery } from "@/components/photos/PhotoGallery";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck, LifeBuoy, Printer } from "lucide-react";
import { requireUser, isAdminSession } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getMatch, releaseDate } from "@/lib/matches";
import { ManualPaymentProvider } from "@/lib/payments";
import { formatDate, formatDateTime, formatKg, formatMoney, nowMs, todayIso } from "@/lib/format";
import { AdminPayoutForm } from "@/components/admin/PayoutForm";
import { PAYMENT_WINDOW_HOURS } from "@/lib/marketplace/housekeeping";
import { REQUEST_WINDOW_HOURS } from "@/lib/marketplace/notify";
import { RequestReview } from "@/components/match/RequestReview";
import { cityName } from "@/components/journeys/JourneyCard";
import { Timeline } from "@/components/match/Timeline";
import { CancelRequestForm, WithdrawCancellation } from "@/components/match/CancelRequest";
import { Chat } from "@/components/match/Chat";
import { RecipientPanel } from "@/components/match/RecipientPanel";
import { FollowButton } from "@/components/follow/FollowButton";
import { SenderRating } from "@/components/reviews/SenderRating";
import { SENDER_TAGS, TRAVELLER_TAGS } from "@/lib/reviews";
import { publicEnv } from "@/lib/env";
import { EscrowActions } from "@/components/admin/EscrowActions";
import {
  AdminMarkPaid,
  CancelBookingButton,
  DisputeForm,
  HandoverCodeForm,
  InTransitButton,
  PaymentChooser,
  PaymentReported,
  ReviewForm,
} from "@/components/match/Panels";
import type { CancellationRequestRow, MatchStatus, MessageRow } from "@/types/database";
import { PageTrail } from "@/components/nav/PageTrail";

const closedStatus = (s: MatchStatus) => s === "delivered" || s === "cancelled" || s === "refunded";

export const generateMetadata = localizedMetadata({ title: "Booking", robots: { index: false } }, "meta.titles.booking");

const STATUS_BADGE: Record<string, string> = {
  pending_traveller_approval: "badge-warning",
  pending_payment: "badge-warning",
  paid_escrow: "badge-info",
  handed_to_traveler: "badge-info",
  in_transit: "badge-info",
  delivered: "badge-success",
  disputed: "badge-danger",
  cancelled: "badge-danger",
  refunded: "badge-danger",
};

function Panel({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-card border border-line bg-white p-5 sm:p-6">
      <h2 className="h3-card">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function MatchPage({ params, searchParams }: PageProps<"/dashboard/matches/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/dashboard/matches/${id}`);
  const data = await getMatch(id);
  if (!data) notFound();
  const { match: m, handovers, disputes, reviews } = data;
  const { t, locale } = await getTranslations();
  const supabase = await createClient();

  const isSender = user.id === m.sender_id;
  const isTraveller = user.id === m.traveler_id;
  const isAdmin = isAdminSession(user);
  const p = m.payment;
  const ref = ManualPaymentProvider.referenceFor(m.id);
  const money = (n: number) => formatMoney(n, m.currency, locale);
  const closed = m.status === "cancelled" || m.status === "refunded";
  // The payment window starts when the traveller accepts; a request has its own window to be answered.
  const requested = m.status === "pending_traveller_approval";
  const payDeadline = formatDateTime(new Date(new Date(m.accepted_at ?? m.created_at).getTime() + PAYMENT_WINDOW_HOURS * 3600e3).toISOString(), locale);
  const requestDeadline = formatDateTime(new Date(new Date(m.created_at).getTime() + REQUEST_WINDOW_HOURS * 3600e3).toISOString(), locale);
  const askedKg = Number(m.requested_weight_kg ?? m.agreed_weight_kg);
  const askedPrice = Number(m.requested_price ?? m.agreed_price);
  const adjusted = !requested && m.accepted_at !== null && (askedKg !== Number(m.agreed_weight_kg) || askedPrice !== Number(m.agreed_price));
  const fromRequest = m.status === "cancelled" && (m.declined_at !== null || m.accepted_at === null);
  const paid = p?.status === "held_in_escrow" || p?.status === "released";
  const dropOff = handovers.find((h) => h.handover_type === "drop_off");
  const collection = handovers.find((h) => h.handover_type === "collection");
  const release = releaseDate(handovers);

  // Delivery photos: hub handover photos plus any the recipient added. Private bucket, short-lived links.
  const { data: recipientPhotos } = await supabase.from("delivery_photos").select("path").eq("match_id", m.id).order("created_at");
  const photoGroups = [
    { key: "dropOff", paths: handovers.filter((h) => h.handover_type === "drop_off" && h.photo_url).map((h) => h.photo_url!) },
    { key: "collection", paths: handovers.filter((h) => h.handover_type === "collection" && h.photo_url).map((h) => h.photo_url!) },
    { key: "recipient", paths: (recipientPhotos ?? []).map((r) => r.path) },
  ] as const;
  const allPhotoPaths = photoGroups.flatMap((g) => g.paths);
  const signedPhotos = allPhotoPaths.length ? ((await supabase.storage.from("handover-photos").createSignedUrls(allPhotoPaths, 600)).data ?? []) : [];
  const photoUrl = new Map(signedPhotos.map((s) => [s.path, s.signedUrl]));
  const deliveryPhotos = photoGroups
    .map((g) => ({ key: g.key, urls: g.paths.map((p) => photoUrl.get(p)).filter((u): u is string => Boolean(u)) }))
    .filter((g) => g.urls.length > 0);
  const openDispute = disputes.find((d) => d.status === "open" || d.status === "under_review");
  const lastDispute = disputes[0];
  const otherName = isSender ? m.travellerName : m.senderName;
  const destination = m.trip ? cityName(t, m.trip.destination_city) : "";

  const payoutPromise =
    isAdmin && (p?.status === "held_in_escrow" || p?.status === "released")
      ? supabase.from("payout_details").select("method, currency, account_name, details").eq("user_id", m.traveler_id).maybeSingle().then((r) => r.data)
      : Promise.resolve(null);
  const recipientPromise = isSender || isTraveller || isAdmin
    ? supabase.rpc("get_match_recipient", { p_match: m.id }).then((r) => r.data as { full_name: string; phone: string | null; email?: string | null; track_token?: string; notified_at?: string | null } | null)
    : Promise.resolve(null);
  const followPromise = isSender
    ? supabase.from("traveller_follows").select("traveller_id").eq("traveller_id", m.traveler_id).maybeSingle().then((r) => Boolean(r.data))
    : Promise.resolve(false);
  const savedPromise =
    isSender && !closedStatus(m.status)
      ? supabase.from("saved_recipients").select("id, full_name, phone, email").order("last_used_at", { ascending: false }).limit(20).then((r) => r.data ?? [])
      : Promise.resolve([]);
  const payoutRecordPromise =
    (isTraveller || isAdmin) && p?.status === "released"
      ? supabase.from("payouts").select("paid_on, method, reference, amount, note").eq("payment_id", p.id).maybeSingle().then((r) => r.data)
      : Promise.resolve(null);
  // Phase 1: collection happens at the Zareguzo hub in the destination city, if there is one.
  const destHubPromise = m.trip
    ? supabase.from("hubs").select("name, address, opening_hours").eq("status", "active").ilike("city", m.trip.destination_city).limit(1).maybeSingle().then((r) => r.data)
    : Promise.resolve(null);
  // Outbound (e.g. from Addis Ababa): the sender may drop the parcel at the hub in the departure city instead.
  const originHubPromise = m.trip
    ? supabase.from("hubs").select("name").eq("status", "active").ilike("city", m.trip.departure_city).limit(1).maybeSingle().then((r) => r.data)
    : Promise.resolve(null);
  const cancelPromise = supabase
    .from("cancellation_requests")
    .select("*")
    .eq("match_id", m.id)
    .order("created_at", { ascending: false })
    .limit(5)
    .then((r) => (r.data ?? []) as CancellationRequestRow[]);
  // Opening the booking (and its chat) clears its "new message" notifications.
  if (isSender || isTraveller) await markChatNotificationsRead(supabase, user.id, m.id);
  const [codes, contacts, messages, payMethods, travellerPayout, recipient, savedRecipients, following, payoutRecord, cancelRequests, destHub, originHub] = await Promise.all([
    isSender && paid ? supabase.rpc("get_match_codes", { p_match_id: m.id }).then((r) => r.data?.[0] ?? null) : null,
    m.contact_revealed_at ? supabase.rpc("get_match_contacts", { p_match_id: m.id }).then((r) => r.data ?? []) : [],
    supabase.from("messages").select("*").eq("match_id", m.id).order("sent_at").limit(500).then((r) => (r.data ?? []) as MessageRow[]),
    // Methods the sender can use right now: those with active payment details for this currency (or any).
    isSender && p?.status === "pending" && !requested
      ? supabase
          .from("payment_accounts")
          .select("method, currency")
          .eq("active", true)
          .then((r) => [...new Set((r.data ?? []).filter((a) => a.currency === null || a.currency === p.currency).map((a) => a.method))])
      : [],
    payoutPromise,
    recipientPromise,
    savedPromise,
    followPromise,
    payoutRecordPromise,
    cancelPromise,
    destHubPromise,
    originHubPromise,
  ]);
  const cancelPending = cancelRequests.find((c) => c.status === "pending");
  const cancelApproved = cancelRequests.find((c) => c.status === "approved");
  const cancelRefused = cancelRequests.find((c) => c.status === "refused");
  const cancelReason = (c: CancellationRequestRow) => t(`cancel.reasons.${c.reason}`) + (c.details ? ` · "${c.details}"` : "");
  const trackUrl = recipient?.track_token ? `${publicEnv.appUrl()}/track/${recipient.track_token}` : null;
  const canDispute =
    (isSender || isTraveller) &&
    !openDispute &&
    (["paid_escrow", "handed_to_traveler", "in_transit"].includes(m.status) || (m.status === "delivered" && release !== null && release > new Date()));
  const reviewed = reviews.some((r) => r.reviewer_id === user.id);

  return (
    <section className="print-summary container-page py-12 lg:py-16">
      <PageTrail back={isTraveller ? "/dashboard#deliveries" : "/dashboard#bookings"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: isTraveller ? t("crumbs.deliveries") : t("crumbs.bookings"), href: isTraveller ? "/dashboard#deliveries" : "/dashboard#bookings" }, { label: ref }]} />

      <header className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="h1-page">{t("match.title", { ref })}</h1>
        <span className={STATUS_BADGE[m.status]}>{t(`match.status.${m.status}`)}</span>
        {isSender && m.status === "delivered" && (
          <Link href={`/post/item?again=${m.id}`} data-testid="send-again" className="btn-secondary ml-auto w-full gap-2 sm:w-auto">
            <RotateCcw aria-hidden className="h-4 w-4" /> {t("sendAgain.button")}
          </Link>
        )}
      </header>
      {m.trip && (
        <p className="mt-1 text-lg font-bold">
          {cityName(t, m.trip.departure_city)} <span className="text-accent-500">→</span> {destination} · {formatDate(m.trip.flight_date, locale)}
        </p>
      )}

      {sp.offered && m.status === "pending_payment" && (
        <p className="mt-4 rounded-lg border border-success/30 bg-success-bg px-4 py-3 font-medium text-success">{t("tripParcels.offered")}</p>
      )}

      <div id="timeline" className="mt-6 scroll-mt-24 rounded-card border border-line bg-surface p-4 sm:p-6">
        <Timeline
          t={t}
          locale={locale}
          role={isSender ? "sender" : isTraveller ? "traveller" : "admin"}
          status={m.status}
          paymentStatus={p?.status ?? null}
          createdAt={m.accepted_at ?? m.created_at}
          requested={requested}
          requestDeadline={requestDeadline}
          requestKg={formatKg(askedKg)}
          requestPrice={money(askedPrice)}
          paidAt={p?.held_at ?? null}
          reportedPaidAt={p?.sender_reported_paid_at ?? null}
          releasedAt={p?.released_at ?? null}
          dropOffAt={dropOff?.handover_at ?? null}
          collectionAt={collection?.handover_at ?? null}
          flightDate={m.trip?.flight_date ?? null}
          releaseFrom={release}
          amount={money(p ? Number(p.amount) : m.agreed_price)}
          payDeadline={payDeadline}
          otherName={otherName}
          city={destination}
          openDispute={Boolean(openDispute)}
          reviewed={reviewed}
          recipientNamed={Boolean(recipient)}
          hubCollection={Boolean(destHub)}
          cancelPending={Boolean(cancelPending)}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-start">
        <div className="space-y-6">
          {/* Booking request: the traveller answers; the sender waits (and can withdraw). */}
          {requested && isTraveller && (
            <Panel title={t("match.request.title")} id="review">
              <p className="mb-4">{t("match.request.intro", { name: m.senderName })}</p>
              <RequestReview
                matchId={m.id}
                askedKg={askedKg}
                askedPrice={askedPrice}
                remainingKg={Number(m.trip?.remaining_kg ?? 0)}
                pricePerKg={Number(m.trip?.price_per_kg ?? 0)}
                currency={m.currency}
              />
              <p className="mt-4 text-sm text-ink-muted">⏳ {t("match.request.answerBy", { deadline: requestDeadline })}</p>
              <p className="mt-2 flex items-start gap-2 text-sm text-ink-muted">
                <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t("trust.contactHiddenUntilPaid")}
              </p>
            </Panel>
          )}
          {requested && isSender && (
            <Panel title={t("match.request.senderTitle")} id="review">
              <p className="font-semibold" data-testid="request-waiting">{t("match.request.senderWaiting")}</p>
              <p className="mt-2 text-ink-muted">{t("match.request.senderWaitingBody", { name: m.travellerName, deadline: requestDeadline })}</p>
              <div className="mt-4 rounded-lg border border-line bg-surface p-4">
                <p className="text-sm text-ink-muted">{t("match.request.asked")}</p>
                <p className="text-xl font-extrabold">{t("match.request.askedValue", { kg: formatKg(askedKg), price: money(askedPrice) })}</p>
              </div>
              {m.trip && askedKg > Number(m.trip.remaining_kg) && (
                <p className="mt-3 rounded-lg border border-warning/30 bg-warning-bg p-3 text-sm font-medium">
                  {t("match.request.senderOverSpace", { remaining: formatKg(Number(m.trip.remaining_kg)) })}
                </p>
              )}
              <p className="mt-3 flex items-start gap-2 text-sm text-ink-muted">
                <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t("trust.contactHiddenUntilPaid")}
              </p>
              <div className="mt-4 border-t border-line pt-4">
                <CancelBookingButton matchId={m.id} label={t("match.request.withdraw")} success="toast.requestWithdrawn" />
              </div>
            </Panel>
          )}

          {/* Summary */}
          <Panel title={t("match.summary.item")}>
            <p className="font-semibold">{m.item?.description}</p>
            {/* Each side sees the other's note; admins see both. Notes are shown as written. */}
            {(isTraveller || isAdmin) && m.item?.sender_note && (
              <div className="mt-4 rounded-lg border border-line bg-surface p-3">
                <p className="text-sm font-bold">{t("match.senderNote")}</p>
                <p className="mt-1 whitespace-pre-line break-words text-sm">{m.item.sender_note}</p>
              </div>
            )}
            {(isSender || isAdmin) && m.trip?.traveller_note && (
              <div className="mt-4 rounded-lg border border-line bg-surface p-3">
                <p className="text-sm font-bold">{t("match.travellerNote")}</p>
                <p className="mt-1 whitespace-pre-line break-words text-sm">{m.trip.traveller_note}</p>
              </div>
            )}
            {m.item?.photo_urls && m.item.photo_urls.length > 0 && (
              <div className="mt-4">
                <PhotoGallery urls={m.item.photo_urls} alt={m.item.description} />
              </div>
            )}
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {[
                [t("match.summary.weight"), `${formatKg(m.agreed_weight_kg)} kg`],
                [t("match.summary.price"), money(m.agreed_price)],
                [t("match.summary.sender"), isTraveller ? <SenderRating key="s" t={t} id={m.sender_id} name={m.senderName} avg={m.senderRating.avg} count={m.senderRating.count} /> : m.senderName],
                [t("match.summary.traveller"), isSender ? <Link key="t" href={`/travellers/${m.traveler_id}`} className="text-brand-600 hover:underline">{m.travellerName}</Link> : m.travellerName],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded-lg border border-line bg-surface p-3">
                  <dt className="text-ink-muted">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            {isSender && (
              <div className="mt-4">
                <FollowButton travellerId={m.traveler_id} following={following} loggedIn name={m.travellerName} />
              </div>
            )}
            {isTraveller && p && (
              <p className="mt-3 text-sm text-ink-muted">
                {t("match.summary.earnings", { amount: money(Number(p.amount) - Number(p.platform_fee)), fee: money(Number(p.platform_fee)) })}
              </p>
            )}
          </Panel>

          {/* Payment */}
          <Panel title={t("match.payment.title")} id="payment">
            {m.status === "cancelled" && fromRequest ? (
              <div className="space-y-3" data-testid="request-outcome">
                <p className="font-medium">
                  {m.declined_at
                    ? isTraveller ? t("match.request.declinedYou") : t("match.request.declined", { name: m.travellerName })
                    : m.auto_cancelled_at
                      ? t("match.request.expired")
                      : isSender ? t("match.request.withdrawnYou") : t("match.request.withdrawn")}
                </p>
                {m.declined_at && m.decline_reason && (isSender || isTraveller || isAdmin) && (
                  <p className="rounded-lg border border-line bg-surface p-3 text-sm">
                    {isTraveller ? t("match.request.yourReason", { reason: m.decline_reason }) : t("match.request.reason", { reason: m.decline_reason })}
                  </p>
                )}
                {isSender && (
                  <Link href="/live-journeys" className="btn-secondary w-full sm:w-auto">{t("match.request.findAnother")}</Link>
                )}
              </div>
            ) : m.status === "cancelled" ? (
              <p className="text-ink-muted">{m.auto_cancelled_at ? t("match.payment.autoCancelled", { hours: PAYMENT_WINDOW_HOURS }) : t("match.payment.cancelled")}</p>
            ) : requested ? (
              <p className="text-ink-muted" data-testid="pay-after-accept">{isSender ? t("match.request.payLater") : t("match.request.travellerPayLater")}</p>
            ) : p?.status === "refunded" ? (
              <p className="badge-danger">{t("match.payment.refunded")}</p>
            ) : p?.status === "released" ? (
              <div className="space-y-3">
                <p className="badge-success">{t("match.payment.released")}</p>
                {isTraveller && (
                  <p className={`rounded-lg px-4 py-3 font-medium ${payoutRecord ? "bg-success-bg text-success" : "bg-info-bg text-info"}`}>
                    {payoutRecord
                      ? `${money(Number(payoutRecord.amount))} · ${t("payout.sent.paidLine", { date: formatDate(payoutRecord.paid_on, locale), method: t(`payout.sent.methods.${payoutRecord.method as "other"}`), ref: payoutRecord.reference })}`
                      : t("payout.sent.pendingLine", { date: p.released_at ? formatDate(p.released_at, locale) : "" })}
                  </p>
                )}
              </div>
            ) : paid ? (
              <p className="flex items-center gap-2 rounded-lg bg-success-bg px-4 py-3 font-bold text-success">
                <ShieldCheck aria-hidden className="h-5 w-5" /> {t("escrow.heldBadge")}
              </p>
            ) : isSender && p && p.sender_reported_paid_at ? (
              <PaymentReported reference={ref} method={p.method} reportedAt={p.sender_reported_paid_at} note={p.sender_payment_note} />
            ) : isSender && p ? (
              <div className="space-y-4">
                {m.accepted_at && (
                  <p className="rounded-lg border border-success/30 bg-success-bg px-4 py-3 font-medium text-success" data-testid="accepted-banner">
                    {t("match.request.payAfterAccept")}
                  </p>
                )}
                {adjusted && (
                  <p className="rounded-lg border border-warning/30 bg-warning-bg p-3 text-sm font-medium" data-testid="adjusted-note">
                    {t("match.request.changed", { askedKg: formatKg(askedKg), askedPrice: money(askedPrice), kg: formatKg(m.agreed_weight_kg), price: money(m.agreed_price) })}
                  </p>
                )}
              <PaymentChooser matchId={m.id} current={p.method} reference={ref} available={payMethods} currency={m.currency} amount={money(Number(p.amount))} />
              </div>
            ) : (
              <p className="text-ink-muted">{p?.sender_reported_paid_at ? t("match.payment.report.travellerChecking") : t("match.payment.travellerWaiting")}</p>
            )}
            {m.status === "pending_payment" && (isSender || isTraveller) && !p?.sender_reported_paid_at && (
              <p className="mt-4 rounded-lg border border-warning/30 bg-warning-bg p-3 text-sm font-medium">
                ⏳ {t(isSender ? "match.payment.deadline" : "match.payment.deadlineTraveller", { time: payDeadline })}
              </p>
            )}
            {m.status === "pending_payment" && (isSender || isTraveller) && (
              <div className="mt-4 border-t border-line pt-4">
                <CancelBookingButton matchId={m.id} label={isSender ? t("match.payment.cancel") : t("match.payment.decline")} />
              </div>
            )}
          </Panel>

          {/* Codes (sender) */}
          {isSender && !closed && (
            <Panel title={t("match.codes.title")} id="codes">
              {codes ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    [t("match.codes.dropOff"), codes.drop_off_code, t("match.codes.dropOffHint")],
                    [t("match.codes.collection"), codes.collection_code, t("match.codes.collectionHint", { city: destination })],
                  ].map(([label, code, hint]) => (
                    <div key={label} className="rounded-lg border border-line bg-surface p-4">
                      <p className="text-sm font-semibold text-ink-muted">{label}</p>
                      <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.3em]">{code}</p>
                      <p className="mt-2 text-sm text-ink-muted">{hint}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-ink-muted">{t("match.codes.hidden")}</p>
              )}
            </Panel>
          )}

          {/* Recipient at the destination */}
          {(isSender || isAdmin) && !closed && (
            <Panel title={t("recipient.title", { city: destination })} id="recipient">
              <RecipientPanel
                matchId={m.id}
                recipient={recipient && recipient.track_token ? { full_name: recipient.full_name, phone: recipient.phone ?? "", email: recipient.email ?? null, track_token: recipient.track_token, notified_at: recipient.notified_at ?? null } : null}
                trackUrl={trackUrl}
                editable={isSender && m.status !== "delivered"}
                paid={paid}
                saved={savedRecipients}
              />
            </Panel>
          )}
          {isTraveller && !closed && recipient && (
            <Panel title={t("recipient.title", { city: destination })} id="recipient">
              <p className="font-semibold">{recipient.full_name}</p>
              {recipient.phone ? (
                <a href={`tel:${recipient.phone}`} className="flex min-h-11 items-center font-semibold text-brand-600">{recipient.phone}</a>
              ) : (
                <p className="mt-1 text-sm text-ink-muted">{t("recipient.travellerPhoneLater")}</p>
              )}
              <p className="mt-2 text-sm text-ink-muted">{t("recipient.travellerHint")}</p>
            </Panel>
          )}

          {/* Handover */}
          {!closed && (
            <Panel title={t("match.handover.title")} id="handover">
              {collection ? (
                <p className="rounded-lg bg-success-bg px-4 py-3 font-medium text-success">
                  {t("match.handover.delivered", {
                    date: formatDate(collection.handover_at, locale),
                    release: release ? formatDate(release.toISOString(), locale) : "",
                  })}
                </p>
              ) : !paid ? (
                <p className="text-ink-muted">{t("match.handover.waitingPayment")}</p>
              ) : isTraveller && m.status === "paid_escrow" ? (
                <div className="space-y-4">
                  <p className="rounded-lg bg-info-bg px-4 py-3 text-sm text-info" data-testid="direct-handover">{t("match.handover.direct", { name: otherName })}</p>
                  {originHub && (
                    <p className="text-sm text-ink-muted" data-testid="origin-hub">
                      {t("match.handover.originHub", { city: m.trip ? cityName(t, m.trip.departure_city) : "" })}{" "}
                      <a href="/hubs" className="font-semibold text-brand-600 hover:underline">{t("hubs.link")}</a>
                    </p>
                  )}
                  <HandoverCodeForm matchId={m.id} type="drop_off" />
                  <p className="text-sm text-ink-muted">
                    {t("match.handover.refuseHint")}{" "}
                    <a href="#cancel" className="font-semibold text-brand-600 hover:underline">{t("match.handover.refuseLink")}</a>
                  </p>
                </div>
              ) : isTraveller && (m.status === "handed_to_traveler" || m.status === "in_transit") ? (
                <div className="space-y-4">
                  {m.status === "handed_to_traveler" && <InTransitButton matchId={m.id} />}
                  {destHub ? (
                    <HubCollectionNote t={t} city={destination} hub={destHub} traveller />
                  ) : (
                    <HandoverCodeForm matchId={m.id} type="collection" />
                  )}
                </div>
              ) : m.status === "paid_escrow" ? (
                <div className="space-y-3">
                  <p className="rounded-lg bg-info-bg px-4 py-3 text-sm text-info" data-testid="direct-handover">{t("match.handover.direct", { name: otherName })}</p>
                  {originHub && (
                    <p className="text-sm text-ink-muted" data-testid="origin-hub">
                      {t("match.handover.originHub", { city: m.trip ? cityName(t, m.trip.departure_city) : "" })}{" "}
                      <a href="/hubs" className="font-semibold text-brand-600 hover:underline">{t("hubs.link")}</a>
                    </p>
                  )}
                  <p>{t("match.handover.senderWaitingDropOff")}</p>
                  {destHub && <HubCollectionNote t={t} city={destination} hub={destHub} />}
                </div>
              ) : destHub ? (
                <HubCollectionNote t={t} city={destination} hub={destHub} />
              ) : (
                <p>{t("match.handover.senderWithTraveller")}</p>
              )}
            </Panel>
          )}

          {/* Delivery photos */}
          {deliveryPhotos.length > 0 && (
            <Panel title={t("match.photos.title")}>
              <p className="text-sm text-ink-muted">{t("match.photos.hint")}</p>
              <div className="mt-3 space-y-4">
                {deliveryPhotos.map((g) => (
                  <div key={g.key}>
                    <p className="text-sm font-bold">{t(`match.photos.${g.key}`)}</p>
                    <div className="mt-2">
                      <PhotoGallery urls={g.urls} alt={t(`match.photos.${g.key}`)} unoptimized coverBadge={false} />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {(isSender || isTraveller) && ["paid_escrow", "handed_to_traveler", "in_transit"].includes(m.status) && (
            <Link
              href={`/dashboard/matches/${m.id}/label`}
              className="card flex min-h-12 items-start gap-3 bg-white px-4 py-3 hover:border-brand-500"
              data-testid="label-link"
            >
              <Printer aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" strokeWidth={2} />
              <span>
                <span className="block font-semibold text-brand-600">{t("packing.link")} →</span>
                <span className="block text-sm text-ink-muted">{t("packing.linkHint")}</span>
              </span>
            </Link>
          )}

          {!isAdmin && (
            <Link
              href={`/dashboard/support?booking=${m.id}#new-request`}
              className="card flex min-h-12 items-center gap-3 bg-white px-4 py-3 font-semibold text-brand-600 hover:border-brand-500"
            >
              <LifeBuoy aria-hidden className="h-5 w-5 shrink-0" strokeWidth={2} /> {t("support.getHelp")} →
            </Link>
          )}

          {/* Cancellation requests: paid, not yet handed over */}
          {(isSender || isTraveller || isAdmin) && (m.status === "paid_escrow" || cancelApproved) && (
            <Panel title={t("cancel.title")} id="cancel">
              {cancelApproved ? (
                <p className="font-medium" data-testid="cancel-outcome">
                  {(() => {
                    const date = formatDate(cancelApproved.decided_at ?? cancelApproved.created_at, locale);
                    const refund = Number(cancelApproved.refund_amount ?? p?.amount ?? 0);
                    const kept = Math.max(0, Math.round((Number(p?.amount ?? 0) - refund) * 100) / 100);
                    if (isTraveller) return kept > 0 ? t("cancel.approvedTravellerPartial", { date, kept: money(kept) }) : t("cancel.approvedTraveller", { date });
                    return kept > 0 ? t("cancel.approvedSenderPartial", { date, refund: money(refund), kept: money(kept) }) : t("cancel.approvedSender", { date, refund: money(refund) });
                  })()}
                </p>
              ) : cancelPending ? (
                <div data-testid="cancel-pending">
                  <p>
                    {cancelPending.requested_by === user.id
                      ? t("cancel.pendingMine", { date: formatDate(cancelPending.created_at, locale), reason: cancelReason(cancelPending) })
                      : t("cancel.pendingOther", {
                          name: cancelPending.requested_by === m.sender_id ? m.senderName : m.travellerName,
                          date: formatDate(cancelPending.created_at, locale),
                          reason: cancelReason(cancelPending),
                        })}
                  </p>
                  {cancelPending.requested_by === user.id && <WithdrawCancellation requestId={cancelPending.id} matchId={m.id} />}
                  {isAdmin && (
                    <Link href="/admin/cancellations" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">
                      Review in Admin → Cancellations →
                    </Link>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {cancelRefused && (
                    <p className="rounded-lg border border-line bg-surface p-3 text-sm">
                      {t("cancel.refused", { date: formatDate(cancelRefused.decided_at ?? cancelRefused.created_at, locale), note: cancelRefused.decision_note ?? "" })}
                    </p>
                  )}
                  {!isAdmin && (
                    <>
                      <p className="text-sm text-ink-muted">{t("cancel.intro", { other: otherName })}</p>
                      <CancelRequestForm matchId={m.id} other={otherName} traveller={isTraveller} />
                    </>
                  )}
                </div>
              )}
            </Panel>
          )}

          {/* Dispute */}
          {(openDispute || canDispute || lastDispute) && (
            <Panel title={t("match.dispute.title")} id="dispute">
              {openDispute ? (
                <p className="rounded-lg bg-danger-bg px-4 py-3 font-medium text-danger">{t("match.dispute.open")}</p>
              ) : (
                <div className="space-y-3">
                  {lastDispute && <p className="text-sm text-ink-muted">{t("match.dispute.resolved", { outcome: t(`match.dispute.outcomes.${lastDispute.status}`) })}</p>}
                  {canDispute && (
                    <>
                      <p className="text-sm text-ink-muted">{t("match.dispute.window")}</p>
                      <DisputeForm matchId={m.id} userId={user.id} />
                    </>
                  )}
                </div>
              )}
            </Panel>
          )}

          {/* Review */}
          {m.status === "delivered" && (isSender || isTraveller) && (
            <Panel title={t("match.steps.delivered")} id="review">
              {reviewed ? <p className="text-success">{t("match.review.thanks")}</p> : <ReviewForm matchId={m.id} name={otherName} publicNote={isSender} membersNote={isTraveller} tags={isSender ? TRAVELLER_TAGS : SENDER_TAGS} />}
            </Panel>
          )}

          {/* Admin test tool */}
          {isAdmin && p?.status === "pending" && m.status === "pending_payment" && (
            <section className="rounded-card border-2 border-dashed border-warning bg-warning-bg p-5">
              <h2 className="font-extrabold">{t("match.admin.title")}</h2>
              <p className="mt-1 text-sm text-ink-muted">{t("match.admin.note")}</p>
              {p.sender_reported_paid_at && (
                <p className="mt-3 rounded-lg border border-warning bg-white px-3 py-2 text-sm">
                  <strong>Sender says they&apos;ve paid</strong> by {t(`match.payment.methods.${p.method}`)} on{" "}
                  {formatDateTime(p.sender_reported_paid_at, "en", "Europe/London")}
                  {p.sender_payment_note ? <> · note: <span className="break-words">{p.sender_payment_note}</span></> : null}. Check the account for {ref} before marking it paid.
                </p>
              )}
              <div className="mt-4">
                <AdminMarkPaid paymentId={p.id} method={p.method} defaultReference={p.sender_payment_note} />
              </div>
            </section>
          )}
          {isAdmin && p?.status === "released" && (
            <section className="rounded-card border-2 border-dashed border-warning bg-warning-bg p-5">
              <h2 className="font-extrabold">Admin: payout</h2>
              <p className="mt-1 text-sm">Escrow released{p.released_at ? ` on ${new Date(p.released_at).toUTCString()}` : ""}. Pay the traveller {money(Number(p.amount) - Number(p.platform_fee))}, quoting {ref}.</p>
              <PayoutBox payout={travellerPayout} name={m.travellerName} />
              {payoutRecord && (
                <p className="mt-3 rounded-lg border border-success/40 bg-white px-3 py-2 text-sm">
                  <strong>Paid:</strong> {money(Number(payoutRecord.amount))} on {payoutRecord.paid_on} by {payoutRecord.method.replace("_", " ")}, ref {payoutRecord.reference}
                  {payoutRecord.note ? ` · Note: ${payoutRecord.note}` : ""}
                </p>
              )}
              <div className="mt-4">
                <AdminPayoutForm
                  paymentId={p.id}
                  defaultAmount={Math.round((Number(p.amount) - Number(p.platform_fee)) * 100) / 100}
                  currency={p.currency}
                  defaultMethod={travellerPayout?.method === "telebirr" ? "telebirr" : "bank_transfer"}
                  existing={payoutRecord ? { ...payoutRecord, amount: Number(payoutRecord.amount) } : null}
                  today={todayIso()}
                />
              </div>
            </section>
          )}
          {isAdmin && p?.status === "held_in_escrow" && (
            <section className="rounded-card border-2 border-dashed border-warning bg-warning-bg p-5">
              <h2 className="font-extrabold">Admin: escrow</h2>
              <PayoutBox payout={travellerPayout} name={m.travellerName} />
              <div className="mt-4">
                <EscrowActions
                  paymentId={p.id}
                  canRelease={m.status === "delivered" && !!release && release.getTime() <= nowMs()}
                  releaseNote={
                    m.status !== "delivered"
                      ? "Release opens once the collection handover is confirmed."
                      : release && release.getTime() > nowMs()
                        ? `Dispute window open until ${release.toUTCString()}.`
                        : "The 24-hour dispute window has passed."
                  }
                />
              </div>
            </section>
          )}
          {isAdmin && m.status === "disputed" && (
            <Link href="/admin/disputes" className="btn-secondary w-full">Open the Dispute Centre →</Link>
          )}
        </div>

        <div className="space-y-6 lg:sticky lg:top-24">
          {/* Contact details */}
          {(isSender || isTraveller) && !closed && (
            <Panel title={t("match.contact.title")} id="contact">
              {m.contact_revealed_at ? (
                <>
                <p className="mb-3 flex items-start gap-2 rounded-lg bg-success-bg px-3 py-2 text-sm font-medium text-success" data-testid="contact-revealed-note">
                  <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> {t("match.contact.revealedNote")}
                </p>
                <ul className="space-y-3">
                  {contacts
                    .filter((c) => c.user_id !== user.id)
                    .map((c) => (
                      <li key={c.user_id} className="rounded-lg border border-line bg-surface p-4">
                        <p className="font-bold">{c.full_name}</p>
                        {c.phone ? (
                          <a className="flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-600 hover:underline" href={`tel:${c.phone}`}>
                            <span className="font-normal text-ink-muted">{t("match.contact.phone")}:</span> {c.phone}
                          </a>
                        ) : (
                          <p className="flex min-h-11 items-center text-sm text-ink-muted">
                            {t("match.contact.phone")}: {t("match.contact.notGiven")}
                          </p>
                        )}
                        <a className="flex min-h-11 items-center gap-1 break-all text-sm font-semibold text-brand-600 hover:underline" href={`mailto:${c.email}`}>
                          <span className="font-normal text-ink-muted">{t("match.contact.email")}:</span> {c.email}
                        </a>
                      </li>
                    ))}
                </ul>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-ink-muted" data-testid="contact-locked">{t("match.contact.locked")}</p>
                </div>
              )}
            </Panel>
          )}

          {/* Chat */}
          {(isSender || isTraveller || isAdmin) && (
            <Panel id="chat" title={t("match.chat.title")}>
              <Chat
                matchId={m.id}
                me={user.id}
                otherName={isAdmin && !isSender && !isTraveller ? "" : otherName}
                initial={messages}
                closed={closed || (isAdmin && !isSender && !isTraveller)}
                revealed={Boolean(m.contact_revealed_at)}
              />
            </Panel>
          )}
        </div>
      </div>
      {(isSender || isTraveller) && (
        <BookingActionBar
          t={t}
          matchId={m.id}
          chat
          primary={isTraveller && requested ? "review" : isSender && m.status === "pending_payment" && !m.payment?.sender_reported_paid_at ? "pay" : isTraveller && m.status === "paid_escrow" ? "handover" : null}
        />
      )}
    </section>
  );
}

/** Admin only: where to send the traveller's earnings. */
function PayoutBox({ payout, name }: { payout: { method: string; currency: string; account_name: string; details: string } | null; name: string }) {
  if (!payout) {
    return <p className="mt-3 rounded-lg border border-warning bg-white px-3 py-2 text-sm"><strong>{name}</strong> hasn&apos;t added payout details yet. They were asked to in their release email.</p>;
  }
  return (
    <div className="mt-3 rounded-lg border border-line bg-white p-3 text-sm">
      <p className="font-bold">Payout details · {payout.method === "telebirr" ? "telebirr" : "Bank transfer"} · {payout.currency}</p>
      <p className="mt-1">Account name: {payout.account_name}</p>
      <p className="mt-1 whitespace-pre-line break-words font-mono">{payout.details}</p>
    </div>
  );
}

/** Phase 1: the recipient collects at the Zareguzo hub in the destination city. */
function HubCollectionNote({
  t,
  city,
  hub,
  traveller = false,
}: {
  t: Awaited<ReturnType<typeof getTranslations>>["t"];
  city: string;
  hub: { name: string; address: string | null; opening_hours: string | null };
  traveller?: boolean;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4 text-sm" data-testid="hub-collection">
      <p className="font-semibold">{t("match.handover.hubCollect", { city })}</p>
      {traveller && <p className="mt-1 text-ink-muted">{t("match.handover.hubCollectTraveller", { city })}</p>}
      <p className="mt-2 text-ink-muted">
        {hub.name}
        {hub.address ? ` · ${hub.address}` : ""}
        {hub.opening_hours ? ` · ${hub.opening_hours}` : ""}
      </p>
      <a href="/hubs" className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">{t("hubs.link")}</a>
    </div>
  );
}
