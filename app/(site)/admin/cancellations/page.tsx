import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageTitle, Stat } from "@/components/admin/ui";
import { DecideCancellation } from "@/components/admin/DecideCancellation";
import { formatDate, formatDateTime, formatMoney, nowMs } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import type { CancellationRequestRow } from "@/types/database";

export const metadata: Metadata = { title: "Cancellations" };

const REASON: Record<CancellationRequestRow["reason"], string> = {
  plans_changed: "Plans changed",
  flight_changed: "Flight changed or cancelled",
  item_not_ready: "Item not ready or can't be sent",
  other_person: "Can't reach the other person / can't agree",
  other: "Something else",
  parcel_refused: "Traveller refused the parcel after checking it",
};
const STATUS: Record<CancellationRequestRow["status"], string> = {
  pending: "badge-warning",
  approved: "badge-success",
  refused: "badge-danger",
  withdrawn: "badge-info",
  closed: "badge-info",
};

export default async function CancellationsPage() {
  const supabase = await createClient();
  const [{ data: pending }, { data: recent }] = await Promise.all([
    supabase.from("cancellation_requests").select("*").eq("status", "pending").order("created_at", { ascending: true }).limit(200),
    supabase.from("cancellation_requests").select("*").neq("status", "pending").order("decided_at", { ascending: false, nullsFirst: false }).limit(30),
  ]);
  const all = [...(pending ?? []), ...(recent ?? [])] as CancellationRequestRow[];
  const matchIds = [...new Set(all.map((r) => r.match_id))];
  const [{ data: matches }, { data: pays }] = await Promise.all([
    matchIds.length ? supabase.from("matches").select("id, sender_id, traveler_id, trip_id, agreed_weight_kg").in("id", matchIds) : Promise.resolve({ data: [] }),
    matchIds.length ? supabase.from("payments").select("match_id, amount, currency, status").in("match_id", matchIds) : Promise.resolve({ data: [] }),
  ]);
  const tripIds = [...new Set((matches ?? []).map((m) => m.trip_id))];
  const userIds = [...new Set((matches ?? []).flatMap((m) => [m.sender_id, m.traveler_id]))];
  const [{ data: trips }, { data: users }] = await Promise.all([
    tripIds.length ? supabase.from("trips").select("id, departure_city, destination_city, flight_date").in("id", tripIds) : Promise.resolve({ data: [] }),
    userIds.length ? supabase.from("users").select("id, full_name").in("id", userIds) : Promise.resolve({ data: [] }),
  ]);
  const mById = new Map((matches ?? []).map((m) => [m.id, m]));
  const pay = new Map((pays ?? []).map((p) => [p.match_id, p]));
  const trip = new Map((trips ?? []).map((t) => [t.id, t]));
  const name = new Map((users ?? []).map((u) => [u.id, u.full_name]));

  const now = nowMs();
  const describe = (r: CancellationRequestRow) => {
    const m = mById.get(r.match_id);
    const t = m ? trip.get(m.trip_id) : undefined;
    const p = pay.get(r.match_id);
    const days = t ? Math.round((Date.parse(t.flight_date) - now) / 86_400_000) : null;
    return {
      m,
      t,
      p,
      days,
      who: m ? (r.requested_by === m.sender_id ? `${name.get(m.sender_id) ?? "Sender"} (sender)` : `${name.get(m.traveler_id) ?? "Traveller"} (traveller)`) : "Member",
    };
  };
  const urgent = (pending ?? []).filter((r) => {
    const d = describe(r as CancellationRequestRow).days;
    return d !== null && d <= 2;
  }).length;

  return (
    <>
      <PageTitle
        title="Cancellations"
        hint="Requests to cancel a paid booking before the parcel is handed over, oldest first. Approve with a full or partial refund, or refuse with a reason. Both members are emailed. After a handover, members open a dispute instead."
      />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Waiting for a decision" value={(pending ?? []).length} tone={(pending ?? []).length ? "warning" : undefined} />
        <Stat label="Flight within 2 days" value={urgent} tone={urgent ? "danger" : undefined} />
        <Stat label="Decided (last 30)" value={(recent ?? []).length} />
      </div>

      <h2 className="mt-8 text-lg font-extrabold">Waiting for a decision</h2>
      {(pending ?? []).length === 0 ? (
        <p className="mt-3 rounded-card border border-line bg-surface p-4 text-ink-muted">No cancellation requests waiting.</p>
      ) : (
        <div className="mt-3 space-y-4" data-testid="cancel-queue">
          {(pending as CancellationRequestRow[]).map((r) => {
            const d = describe(r);
            return (
              <article key={r.id} className="rounded-card border border-line bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={`/dashboard/matches/${r.match_id}`} className="font-bold text-brand-600 hover:underline">
                    {ManualPaymentProvider.referenceFor(r.match_id)}
                  </Link>
                  {d.t && (
                    <span className="font-semibold">
                      {d.t.departure_city} → {d.t.destination_city}
                    </span>
                  )}
                  {d.t && <span className={d.days !== null && d.days <= 2 ? "badge-danger" : "badge-info"}>Flight {formatDate(d.t.flight_date, "en")}</span>}
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-ink-muted">Asked by</dt>
                    <dd className="font-semibold">{d.who} · {formatDateTime(r.created_at, "en")}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Paid into escrow</dt>
                    <dd className="font-semibold">{d.p ? formatMoney(Number(d.p.amount), d.p.currency, "en") : "—"}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-ink-muted">Reason</dt>
                    <dd className="font-semibold">
                      {REASON[r.reason]}
                      {r.details && <span className="mt-1 block whitespace-pre-line break-words font-normal">“{r.details}”</span>}
                    </dd>
                  </div>
                </dl>
                <div className="mt-4 border-t border-line pt-4">
                  {d.p && d.p.status === "held_in_escrow" ? (
                    <DecideCancellation requestId={r.id} amount={Number(d.p.amount)} currency={d.p.currency} />
                  ) : (
                    <p className="text-sm text-ink-muted">The payment isn&apos;t in escrow, so this request can only be refused.</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <h2 className="mt-10 text-lg font-extrabold">Recently decided</h2>
      {(recent ?? []).length === 0 ? (
        <p className="mt-3 text-ink-muted">Nothing yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-white">
          {(recent as CancellationRequestRow[]).map((r) => {
            const d = describe(r);
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                <Link href={`/dashboard/matches/${r.match_id}`} className="font-bold text-brand-600 hover:underline">
                  {ManualPaymentProvider.referenceFor(r.match_id)}
                </Link>
                <span className={STATUS[r.status]}>{r.status}</span>
                <span>{REASON[r.reason]}</span>
                {r.status === "approved" && d.p && r.refund_amount !== null && (
                  <span className="font-semibold">
                    Refund {formatMoney(Number(r.refund_amount), d.p.currency, "en")}
                    {Number(r.refund_amount) < Number(d.p.amount) && ` · traveller ${formatMoney(Number(d.p.amount) - Number(r.refund_amount), d.p.currency, "en")}`}
                  </span>
                )}
                <span className="text-ink-muted">{r.decided_at ? formatDateTime(r.decided_at, "en") : ""}</span>
                {r.decision_note && <span className="w-full break-words text-ink-muted">“{r.decision_note}”</span>}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
