import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageTitle, Stat } from "@/components/admin/ui";
import { formatDate, formatMoney, todayIso } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { AdminPayoutForm } from "@/components/admin/PayoutForm";

export const metadata: Metadata = { title: "Payouts" };

const METHOD = { bank_transfer: "Bank transfer", telebirr: "telebirr", other: "Other" } as const;
const day = (iso: string) => formatDate(iso, "en");

export default async function PayoutsPage() {
  const supabase = await createClient();
  const [{ data: releasedOnly }, { data: partial }, { data: recent }] = await Promise.all([
    supabase.from("payments").select("id, match_id, payee_id, amount, platform_fee, currency, released_at, refund_amount").eq("status", "released").order("released_at", { ascending: true }).limit(500),
    // Cancelled with a partial refund: the rest is the traveller's.
    supabase.from("payments").select("id, match_id, payee_id, amount, platform_fee, currency, refunded_at, refund_amount").eq("status", "refunded").not("refund_amount", "is", null).order("refunded_at", { ascending: true }).limit(500),
    supabase.from("payouts").select("*").order("paid_on", { ascending: false }).order("created_at", { ascending: false }).limit(50),
  ]);
  const released = [
    ...(releasedOnly ?? []).map((p) => ({ ...p, cancelled: false })),
    ...(partial ?? [])
      .filter((p) => Number(p.refund_amount) < Number(p.amount))
      .map((p) => ({ ...p, released_at: p.refunded_at, cancelled: true })),
  ];
  const paidIds = new Set<string>();
  if ((released ?? []).length) {
    const ids = (released ?? []).map((p) => p.id);
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await supabase.from("payouts").select("payment_id").in("payment_id", ids.slice(i, i + 200));
      (data ?? []).forEach((r) => paidIds.add(r.payment_id));
    }
  }
  const due = (released ?? []).filter((p) => !paidIds.has(p.id));
  const people = [...new Set([...due.map((p) => p.payee_id), ...(recent ?? []).map((r) => r.traveller_id)])];
  const [{ data: users }, { data: details }] = await Promise.all([
    people.length ? supabase.from("users").select("id, full_name").in("id", people) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
    due.length ? supabase.from("payout_details").select("user_id, method, currency, account_name, details").in("user_id", [...new Set(due.map((p) => p.payee_id))]) : Promise.resolve({ data: [] as { user_id: string; method: string; currency: string; account_name: string; details: string }[] }),
  ]);
  const name = new Map((users ?? []).map((u) => [u.id, u.full_name]));
  const payTo = new Map((details ?? []).map((d) => [d.user_id, d]));
  const oldDays = (iso: string | null) => (iso ? Math.floor((Date.parse(todayIso()) - Date.parse(iso.slice(0, 10))) / 86_400_000) : 0);
  const overdue = due.filter((p) => oldDays(p.released_at) >= 3).length;

  return (
    <>
      <PageTitle
        title="Payouts"
        hint="Released payments waiting to be sent to the traveller, oldest first. After you pay, record the date, method and transfer reference: the traveller is emailed and sees it on their dashboard."
      />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label="To pay" value={due.length} tone={due.length ? "warning" : undefined} />
        <Stat label="Waiting 3+ days" value={overdue} tone={overdue ? "danger" : undefined} />
        <Stat label="Recorded (last 50)" value={(recent ?? []).length} />
      </div>

      <h2 className="mt-8 text-lg font-extrabold">To pay</h2>
      {due.length === 0 ? (
        <p className="mt-3 rounded-card border border-line bg-surface p-4 text-ink-muted">Nothing to pay. Every released payment has a payout recorded.</p>
      ) : (
        <div className="mt-3 space-y-3">
          {due.map((p) => {
            const share = p.cancelled
              ? Math.round((Number(p.amount) - Number(p.refund_amount)) * 100) / 100
              : Math.round((Number(p.amount) - Number(p.platform_fee)) * 100) / 100;
            const d = payTo.get(p.payee_id);
            const age = oldDays(p.released_at);
            return (
              <details key={p.id} className="rounded-card border border-line bg-white">
                <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                  <span className="font-bold">{name.get(p.payee_id) ?? "Traveller"}</span>
                  <span className="font-semibold">{formatMoney(share, p.currency, "en")}</span>
                  <span className="text-sm text-ink-muted">
                    {ManualPaymentProvider.referenceFor(p.match_id)} · {p.cancelled ? "cancelled, partial refund" : "released"} {p.released_at ? day(p.released_at) : "—"}
                  </span>
                  <span className={`ml-auto ${age >= 3 ? "badge-danger" : "badge-warning"}`}>{age === 0 ? "today" : `${age} day${age === 1 ? "" : "s"}`}</span>
                </summary>
                <div className="space-y-4 border-t border-line p-4">
                  {d ? (
                    <div className="rounded-lg border border-line bg-surface p-3 text-sm">
                      <p className="font-bold">Pay to · {d.method === "telebirr" ? "telebirr" : "Bank transfer"} · {d.currency}</p>
                      <p className="mt-1">{d.account_name}</p>
                      <p className="mt-1 whitespace-pre-line break-words">{d.details}</p>
                    </div>
                  ) : (
                    <p className="rounded-lg border border-warning bg-warning-bg px-3 py-2 text-sm">No payout details yet. The traveller was asked to add them in their release email.</p>
                  )}
                  <p className="text-sm">Quote <strong>{ManualPaymentProvider.referenceFor(p.match_id)}</strong> in the transfer. <Link href={`/dashboard/matches/${p.match_id}`} className="font-semibold text-brand-600">Open booking →</Link></p>
                  <AdminPayoutForm
                    paymentId={p.id}
                    defaultAmount={share}
                    currency={p.currency}
                    defaultMethod={d?.method === "telebirr" ? "telebirr" : "bank_transfer"}
                    existing={null}
                    today={todayIso()}
                  />
                </div>
              </details>
            );
          })}
        </div>
      )}

      <h2 className="mt-10 text-lg font-extrabold">Recently paid</h2>
      {(recent ?? []).length === 0 ? (
        <p className="mt-3 rounded-card border border-line bg-surface p-4 text-ink-muted">No payouts recorded yet.</p>
      ) : (
        <table className="rtable mt-3">
          <thead>
            <tr>
              <th scope="col">Paid on</th>
              <th scope="col">Traveller</th>
              <th scope="col">Amount</th>
              <th scope="col">Method</th>
              <th scope="col">Reference</th>
              <th scope="col">Booking</th>
            </tr>
          </thead>
          <tbody>
            {(recent ?? []).map((r) => (
              <tr key={r.id}>
                <td data-label="Paid on" className="whitespace-nowrap">{day(r.paid_on)}</td>
                <td data-label="Traveller">{name.get(r.traveller_id) ?? "—"}</td>
                <td data-label="Amount" className="font-semibold">{formatMoney(Number(r.amount), r.currency, "en")}</td>
                <td data-label="Method">{METHOD[r.method]}</td>
                <td data-label="Reference" className="break-all">{r.reference}</td>
                <td data-label="Booking">
                  <Link href={`/dashboard/matches/${r.match_id}`} className="inline-flex min-h-11 items-center font-mono font-bold text-brand-600">{ManualPaymentProvider.referenceFor(r.match_id)}</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
