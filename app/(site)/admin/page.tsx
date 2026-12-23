import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, nowMs } from "@/lib/format";
import { PageTitle, Stat } from "@/components/admin/ui";
import { SetupCheck } from "@/components/admin/SetupCheck";
import type { CurrencyCode, MatchStatus } from "@/types/database";

export const metadata: Metadata = { title: "Overview" };

/** Bookings that count as transactions (money was or is being moved). */
const PAID: MatchStatus[] = ["paid_escrow", "handed_to_traveler", "in_transit", "delivered", "disputed", "refunded"];

type Money = Map<CurrencyCode, number>;
const add = (m: Money, c: CurrencyCode, n: number) => m.set(c, (m.get(c) ?? 0) + Number(n));
const show = (m: Money) =>
  m.size ? [...m].map(([c, n]) => formatMoney(Math.round(n * 100) / 100, c, "en")).join(" · ") : formatMoney(0, "GBP", "en");

/** Monday of the week containing the date, as YYYY-MM-DD (UTC). */
function weekOf(iso: string) {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function Breakdown({ title, col, rows }: { title: string; col: string; rows: { key: string; count: number; value: Money }[] }) {
  return (
    <section className="rounded-card border border-line bg-white p-4">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">No paid bookings yet.</p>
      ) : (
        <table className="rtable mt-2">
          <thead>
            <tr>
              <th scope="col">{col}</th>
              <th scope="col">Bookings</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td data-label="">{r.key}</td>
                <td data-label="Bookings">{r.count}</td>
                <td data-label="Value">{show(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function group<T>(items: T[], key: (t: T) => string, value: (t: T) => [CurrencyCode, number]) {
  const out = new Map<string, { key: string; count: number; value: Money }>();
  for (const it of items) {
    const k = key(it);
    const row = out.get(k) ?? { key: k, count: 0, value: new Map() };
    row.count += 1;
    add(row.value, ...value(it));
    out.set(k, row);
  }
  return [...out.values()];
}

export default async function AdminOverview() {
  const supabase = await createClient();
  const since = new Date(nowMs() - 8 * 7 * 24 * 3600 * 1000).toISOString();
  const count = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);

  const [users, pendingKyc, openDisputes, awaitingPayment, toCheck, { data: escrow }, { data: matches }] = await Promise.all([
    count(supabase.from("users").select("id", { count: "exact", head: true })),
    count(supabase.from("users").select("id", { count: "exact", head: true }).eq("kyc_status", "pending")),
    count(supabase.from("disputes").select("id", { count: "exact", head: true }).in("status", ["open", "under_review"])),
    count(supabase.from("matches").select("id", { count: "exact", head: true }).eq("status", "pending_payment")),
    count(supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending").not("sender_reported_paid_at", "is", null)),
    supabase.from("payments").select("amount, currency").eq("status", "held_in_escrow"),
    supabase
      .from("matches")
      .select("created_at, agreed_price, currency, status, trips(departure_city, destination_city)")
      .in("status", PAID)
      .gte("created_at", since)
      .limit(5000),
  ]);

  const escrowTotal: Money = new Map();
  (escrow ?? []).forEach((p) => add(escrowTotal, p.currency, p.amount));

  type M = NonNullable<typeof matches>[number];
  const rows = (matches ?? []) as M[];
  const trip = (m: M) => (Array.isArray(m.trips) ? m.trips[0] : m.trips) as { departure_city: string; destination_city: string } | null;
  const val = (m: M): [CurrencyCode, number] => [m.currency, m.agreed_price];

  const byWeek = group(rows, (m) => `w/c ${weekOf(m.created_at)}`, val).sort((a, b) => b.key.localeCompare(a.key));
  const byRoute = group(rows, (m) => (trip(m) ? `${trip(m)!.departure_city} → ${trip(m)!.destination_city}` : "Unknown"), val).sort((a, b) => b.count - a.count);
  const byCity = group(rows, (m) => trip(m)?.departure_city ?? "Unknown", val).sort((a, b) => b.count - a.count);

  return (
    <>
      <PageTitle title="Overview" hint="Paid bookings over the last 8 weeks. Amounts are shown per currency, not converted." />
      <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Held in escrow" value={show(escrowTotal)} href="/admin/matches?status=paid_escrow" />
        <Stat label="Open disputes" value={openDisputes} href="/admin/disputes" tone={openDisputes ? "danger" : undefined} />
        <Stat label="ID checks waiting" value={pendingKyc} href="/admin/kyc" tone={pendingKyc ? "warning" : undefined} />
        <Stat label="Payments to check" value={toCheck} href="/admin/matches?status=to_check" tone={toCheck ? "warning" : undefined} />
        <Stat label="Waiting for payment" value={awaitingPayment} href="/admin/matches?status=pending_payment" />
        <Stat label="Accounts" value={users} href="/admin/users" />
      </dl>
      <SetupCheck />
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Breakdown title="By week" col="Week" rows={byWeek} />
        <Breakdown title="By route" col="Route" rows={byRoute} />
        <Breakdown title="By departure city" col="City" rows={byCity} />
      </div>
    </>
  );
}
