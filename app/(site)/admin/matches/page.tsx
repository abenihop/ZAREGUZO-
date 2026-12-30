import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatKg, formatMoney } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { EmptyRow, FilterBar, PageTitle, Pager, StatusBadge } from "@/components/admin/ui";
import type { MatchStatus } from "@/types/database";

export const metadata: Metadata = { title: "Bookings" };
const PAGE = 25;
const STATUSES: MatchStatus[] = ["pending_traveller_approval", "pending_payment", "paid_escrow", "handed_to_traveler", "in_transit", "delivered", "disputed", "cancelled", "refunded"];

/** "ZG-1A2B3C4D" or a pasted id → the id range it covers. */
function referenceRange(ref: string) {
  const hex = ref.replace(/^ZG-?/i, "").replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{8,32}$/.test(hex)) return null;
  const pad = (c: string) => {
    const h = (hex + c.repeat(32)).slice(0, 32);
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };
  return [pad("0"), pad("f")] as const;
}

export default async function MatchesAdmin({ searchParams }: PageProps<"/admin/matches">) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : undefined);
  const toCheck = one("status") === "to_check";
  const status = STATUSES.find((s) => s === one("status"));
  const ref = one("ref");
  const from = one("from");
  const page = Math.max(1, Number(one("page")) || 1);

  const supabase = await createClient();
  let q = supabase
    .from("matches")
    .select("id, status, agreed_weight_kg, agreed_price, currency, created_at, sender_id, traveler_id, trips!inner(departure_city, destination_city, flight_date), payments!inner(status, method, sender_reported_paid_at)")
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE);
  if (status) q = q.eq("status", status);
  if (toCheck) q = q.eq("payments.status", "pending").not("payments.sender_reported_paid_at", "is", null);
  if (from) q = q.ilike("trips.departure_city", `%${from.replace(/[%_,()]/g, "")}%`);
  const range = ref ? referenceRange(ref) : null;
  if (range) q = q.gte("id", range[0]).lte("id", range[1]);
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);

  const ids = [...new Set(rows.flatMap((m) => [m.sender_id, m.traveler_id]))];
  const { data: people } = ids.length ? await supabase.from("users").select("id, full_name").in("id", ids) : { data: [] };
  const name = (id: string) => people?.find((p) => p.id === id)?.full_name ?? "—";
  const first = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null;

  return (
    <>
      <PageTitle title="Bookings" hint="Open a booking to mark a manual payment as received, release escrow or refund." />
      <FilterBar>
        <div>
          <label htmlFor="ref" className="field-label">Reference</label>
          <input id="ref" name="ref" defaultValue={ref} placeholder="ZG-1A2B3C4D" className="field-input" />
        </div>
        <div>
          <label htmlFor="status" className="field-label">Status</label>
          <select id="status" name="status" defaultValue={toCheck ? "to_check" : (status ?? "")} className="field-input">
            <option value="">All</option>
            <option value="to_check">Payment to check</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="from" className="field-label">Departure city</label>
          <input id="from" name="from" defaultValue={from} placeholder="London" className="field-input" />
        </div>
      </FilterBar>
      {ref && !range && <p className="mt-3 text-sm text-danger">That doesn&apos;t look like a booking reference.</p>}

      <div className="mt-6">
        {rows.length === 0 ? (
          <EmptyRow>No bookings match these filters.</EmptyRow>
        ) : (
          <table className="rtable">
            <thead>
              <tr>
                <th scope="col">Reference</th>
                <th scope="col">Route</th>
                <th scope="col">Sender → Traveller</th>
                <th scope="col">Weight · Price</th>
                <th scope="col">Status</th>
                <th scope="col">Payment</th>
                <th scope="col">Created</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const trip = first(m.trips as unknown as { departure_city: string; destination_city: string } | null);
                const pay = first(m.payments as unknown as { status: string; method: string; sender_reported_paid_at: string | null } | null);
                return (
                  <tr key={m.id}>
                    <td data-label="">
                      <Link href={`/dashboard/matches/${m.id}`} className="inline-flex min-h-11 items-center font-mono font-bold text-brand-600">
                        {ManualPaymentProvider.referenceFor(m.id)}
                      </Link>
                    </td>
                    <td data-label="Route">{trip ? `${trip.departure_city} → ${trip.destination_city}` : "—"}</td>
                    <td data-label="People">{name(m.sender_id)} → {name(m.traveler_id)}</td>
                    <td data-label="Weight · Price">{formatKg(m.agreed_weight_kg)} kg · {formatMoney(m.agreed_price, m.currency, "en")}</td>
                    <td data-label="Status"><StatusBadge status={m.status} /></td>
                    <td data-label="Payment">
                      {pay?.status === "pending" && pay.sender_reported_paid_at ? (
                        <span className="badge-warning">Payment to check</span>
                      ) : pay ? (
                        <StatusBadge status={pay.status} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Created">{formatDate(m.created_at.slice(0, 10), "en", false)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} params={{ ref, status: toCheck ? "to_check" : status, from }} />
      </div>
    </>
  );
}
