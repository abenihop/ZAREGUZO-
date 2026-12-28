import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import type { Cell } from "./csv";

/**
 * Accounting exports. Dates are calendar days in UTC, both ends included.
 * - bookings: by the day the booking was made
 * - payments: by the day the payment was received into escrow
 * - payouts:  by the day escrow was released to the traveller
 * - summary:  totals per currency for the same range
 */
export const EXPORT_KINDS = ["bookings", "payments", "payouts", "summary"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

const MAX_ROWS = 20000;
const money = (n: number | null | undefined) => (n === null || n === undefined ? null : Math.round(Number(n) * 100) / 100);
const ts = (iso: string | null | undefined) => (iso ? iso.replace("T", " ").slice(0, 16) : "");
const ref = (id: string) => ManualPaymentProvider.referenceFor(id);

type Range = { from: string; to: string };
const bounds = ({ from, to }: Range) => {
  const end = new Date(`${to}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start: `${from}T00:00:00Z`, end: end.toISOString() };
};

/** Pages through a query 1000 rows at a time. */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const out: T[] = [];
  for (let i = 0; i < MAX_ROWS; i += 1000) {
    const { data, error } = await page(i, i + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function byIds<T extends { id: string }>(table: "users" | "trips" | "matches", ids: string[], columns: string) {
  const admin = createAdminClient();
  const map = new Map<string, T>();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += 200) {
    const { data, error } = await admin.from(table).select(columns).in("id", unique.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as unknown as T[]) map.set(r.id, r);
  }
  return map;
}

type U = { id: string; full_name: string; email: string };
type Tr = { id: string; departure_city: string; destination_city: string; flight_date: string };
type M = {
  id: string; trip_id: string; sender_id: string; traveler_id: string; status: string; agreed_weight_kg: number;
  agreed_price: number; currency: string; created_at: string; auto_cancelled_at: string | null;
};
type P = {
  id: string; match_id: string; amount: number; currency: string; method: string; status: string; platform_fee: number;
  external_reference: string | null; held_at: string | null; released_at: string | null; sender_payment_note: string | null;
  refund_amount: number | null; updated_at: string;
};

const PAY_COLS = "id, match_id, amount, currency, method, status, platform_fee, external_reference, held_at, released_at, sender_payment_note, refund_amount, updated_at";
const M_COLS = "id, trip_id, sender_id, traveler_id, status, agreed_weight_kg, agreed_price, currency, created_at, auto_cancelled_at";

async function bookings(range: Range) {
  const admin = createAdminClient();
  const { start, end } = bounds(range);
  const ms = await all<M>((a, b) => admin.from("matches").select(M_COLS).gte("created_at", start).lt("created_at", end).order("created_at").range(a, b));
  const [users, trips, pays] = await Promise.all([
    byIds<U>("users", ms.flatMap((m) => [m.sender_id, m.traveler_id]), "id, full_name, email"),
    byIds<Tr>("trips", ms.map((m) => m.trip_id), "id, departure_city, destination_city, flight_date"),
    (async () => {
      const map = new Map<string, P>();
      const ids = ms.map((m) => m.id);
      for (let i = 0; i < ids.length; i += 200) {
        const { data, error } = await admin.from("payments").select(PAY_COLS).in("match_id", ids.slice(i, i + 200));
        if (error) throw new Error(error.message);
        for (const p of (data ?? []) as P[]) map.set(p.match_id, p);
      }
      return map;
    })(),
  ]);
  const header = [
    "Reference", "Booked at (UTC)", "Booking status", "From", "To", "Flight date", "Weight (kg)", "Price", "Currency",
    "Sender", "Sender email", "Traveller", "Traveller email", "Payment method", "Payment status", "Paid into escrow (UTC)",
    "Released (UTC)", "Zareguzo fee", "Traveller earnings", "Cancelled automatically",
  ];
  const rows: Cell[][] = ms.map((m) => {
    const s = users.get(m.sender_id), t = users.get(m.traveler_id), tr = trips.get(m.trip_id), p = pays.get(m.id);
    return [
      ref(m.id), ts(m.created_at), m.status, tr?.departure_city, tr?.destination_city, tr?.flight_date, money(m.agreed_weight_kg),
      money(m.agreed_price), m.currency, s?.full_name, s?.email, t?.full_name, t?.email, p?.method, p?.status, ts(p?.held_at),
      ts(p?.released_at), money(p?.platform_fee), p ? money(Number(p.amount) - Number(p.platform_fee)) : null, m.auto_cancelled_at ? "Yes" : "No",
    ];
  });
  return { header, rows };
}

async function paymentsWithContext(column: "held_at" | "released_at", range: Range) {
  const admin = createAdminClient();
  const { start, end } = bounds(range);
  const ps = await all<P>((a, b) => admin.from("payments").select(PAY_COLS).gte(column, start).lt(column, end).order(column).range(a, b));
  const matches = await byIds<M>("matches", ps.map((p) => p.match_id), M_COLS);
  const ms = [...matches.values()];
  const [users, trips] = await Promise.all([
    byIds<U>("users", ms.flatMap((m) => [m.sender_id, m.traveler_id]), "id, full_name, email"),
    byIds<Tr>("trips", ms.map((m) => m.trip_id), "id, departure_city, destination_city, flight_date"),
  ]);
  return { ps, matches, users, trips };
}

async function payments(range: Range) {
  const { ps, matches, users, trips } = await paymentsWithContext("held_at", range);
  const header = [
    "Reference", "Received (UTC)", "Payment status", "Method", "Currency", "Amount received", "Zareguzo fee", "Traveller share",
    "Sender", "Sender email", "Traveller", "From", "To", "Sender's transaction note", "External reference", "Released (UTC)",
    "Refunded", "Refund amount", "Last change (UTC)",
  ];
  const rows: Cell[][] = ps.map((p) => {
    const m = matches.get(p.match_id), s = m && users.get(m.sender_id), t = m && users.get(m.traveler_id), tr = m && trips.get(m.trip_id);
    return [
      ref(p.match_id), ts(p.held_at), p.status, p.method, p.currency, money(p.amount), money(p.platform_fee),
      money(Number(p.amount) - Number(p.platform_fee)), s?.full_name, s?.email, t?.full_name, tr?.departure_city, tr?.destination_city,
      p.sender_payment_note, p.external_reference, ts(p.released_at), p.status === "refunded" ? "Yes" : "No",
      p.status === "refunded" ? money(p.refund_amount ?? p.amount) : "", ts(p.updated_at),
    ];
  });
  return { header, rows };
}

async function payouts(range: Range) {
  const admin = createAdminClient();
  const { ps, matches, users, trips } = await paymentsWithContext("released_at", range);
  const travellerIds = [...new Set([...matches.values()].map((m) => m.traveler_id))];
  const payout = new Map<string, { method: string; currency: string; account_name: string; details: string }>();
  for (let i = 0; i < travellerIds.length; i += 200) {
    const { data, error } = await admin.from("payout_details").select("user_id, method, currency, account_name, details").in("user_id", travellerIds.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const d of data ?? []) payout.set(d.user_id, d);
  }
  const paidOut = new Map<string, { paid_on: string; method: string; reference: string; amount: number }>();
  const payIds = ps.map((p) => p.id);
  for (let i = 0; i < payIds.length; i += 200) {
    const { data, error } = await admin.from("payouts").select("payment_id, paid_on, method, reference, amount").in("payment_id", payIds.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const d of data ?? []) paidOut.set(d.payment_id, d);
  }
  const header = [
    "Reference", "Released (UTC)", "Traveller", "Traveller email", "Currency", "Amount to pay traveller", "Booking total",
    "Zareguzo fee", "From", "To", "Payout method", "Payout account currency", "Account holder", "Account details", "Payment status",
    "Paid out on", "Paid by", "Transfer reference", "Amount paid out",
  ];
  const rows: Cell[][] = ps.map((p) => {
    const m = matches.get(p.match_id), t = m && users.get(m.traveler_id), tr = m && trips.get(m.trip_id), d = m && payout.get(m.traveler_id);
    return [
      ref(p.match_id), ts(p.released_at), t?.full_name, t?.email, p.currency, money(Number(p.amount) - Number(p.platform_fee)), money(p.amount),
      money(p.platform_fee), tr?.departure_city, tr?.destination_city, d?.method ?? "Not added yet", d?.currency, d?.account_name,
      d?.details.replace(/\s*\r?\n\s*/g, " | "), p.status,
      paidOut.get(p.id)?.paid_on ?? "Not paid yet", paidOut.get(p.id)?.method.replace("_", " "), paidOut.get(p.id)?.reference,
      paidOut.has(p.id) ? money(paidOut.get(p.id)!.amount) : undefined,
    ];
  });
  return { header, rows };
}

async function summary(range: Range) {
  const admin = createAdminClient();
  const { start, end } = bounds(range);
  const [ms, held, released, refunded] = await Promise.all([
    all<{ currency: string; status: string }>((a, b) => admin.from("matches").select("currency, status").gte("created_at", start).lt("created_at", end).range(a, b)),
    all<{ currency: string; amount: number }>((a, b) => admin.from("payments").select("currency, amount").gte("held_at", start).lt("held_at", end).range(a, b)),
    all<{ currency: string; amount: number; platform_fee: number }>((a, b) =>
      admin.from("payments").select("currency, amount, platform_fee").eq("status", "released").gte("released_at", start).lt("released_at", end).range(a, b)),
    all<{ currency: string; amount: number }>((a, b) =>
      admin.from("payments").select("currency, amount").eq("status", "refunded").gte("updated_at", start).lt("updated_at", end).range(a, b)),
  ]);
  type Row = { bookings: number; cancelled: number; recCount: number; rec: number; relCount: number; fees: number; toTravellers: number; refCount: number; ref: number };
  const by = new Map<string, Row>();
  const row = (c: string) => {
    if (!by.has(c)) by.set(c, { bookings: 0, cancelled: 0, recCount: 0, rec: 0, relCount: 0, fees: 0, toTravellers: 0, refCount: 0, ref: 0 });
    return by.get(c)!;
  };
  for (const m of ms) { const r = row(m.currency); r.bookings++; if (m.status === "cancelled") r.cancelled++; }
  for (const p of held) { const r = row(p.currency); r.recCount++; r.rec += Number(p.amount); }
  for (const p of released) { const r = row(p.currency); r.relCount++; r.fees += Number(p.platform_fee); r.toTravellers += Number(p.amount) - Number(p.platform_fee); }
  for (const p of refunded) { const r = row(p.currency); r.refCount++; r.ref += Number(p.amount); }
  const header = [
    "Currency", "From", "To", "Bookings made", "Bookings cancelled", "Payments received", "Amount received", "Payments released",
    "Zareguzo fees earned (on released)", "Owed to travellers (released)", "Refunds", "Amount refunded",
  ];
  const rows: Cell[][] = [...by.entries()].sort().map(([c, r]) => [
    c, range.from, range.to, r.bookings, r.cancelled, r.recCount, money(r.rec), r.relCount, money(r.fees), money(r.toTravellers), r.refCount, money(r.ref),
  ]);
  return { header, rows };
}

export async function buildExport(kind: ExportKind, range: Range) {
  switch (kind) {
    case "bookings": return bookings(range);
    case "payments": return payments(range);
    case "payouts": return payouts(range);
    case "summary": return summary(range);
  }
}
