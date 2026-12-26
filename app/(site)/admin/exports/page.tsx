import type { Metadata } from "next";
import { Download } from "lucide-react";
import { PageTitle } from "@/components/admin/ui";
import { todayIso } from "@/lib/format";

export const metadata: Metadata = { title: "Exports" };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const iso = (d: Date) => d.toISOString().slice(0, 10);

function presets(today: string) {
  const t = new Date(`${today}T00:00:00Z`);
  const y = t.getUTCFullYear(), m = t.getUTCMonth();
  const monthStart = new Date(Date.UTC(y, m, 1));
  const lastMonthStart = new Date(Date.UTC(y, m - 1, 1));
  const lastMonthEnd = new Date(Date.UTC(y, m, 0));
  const q = Math.floor(m / 3);
  const lastQStart = new Date(Date.UTC(y, (q - 1) * 3, 1));
  const lastQEnd = new Date(Date.UTC(y, q * 3, 0));
  // UK tax year: 6 April to 5 April.
  const taxStartYear = t >= new Date(Date.UTC(y, 3, 6)) ? y : y - 1;
  return [
    { label: "This month", from: iso(monthStart), to: today },
    { label: "Last month", from: iso(lastMonthStart), to: iso(lastMonthEnd) },
    { label: "Last quarter", from: iso(lastQStart), to: iso(lastQEnd) },
    { label: "This UK tax year", from: `${taxStartYear}-04-06`, to: today },
    { label: "Last UK tax year", from: `${taxStartYear - 1}-04-06`, to: `${taxStartYear}-04-05` },
  ];
}

const EXPORTS = [
  { kind: "summary", title: "Summary by currency", body: "Totals for the period in each currency: bookings, money received, Zareguzo fees earned, amounts owed to travellers and refunds. Start here for your accounts." },
  { kind: "bookings", title: "Bookings", body: "Every booking made in the period, with route, weight, price, sender, traveller, payment status, fee and traveller earnings." },
  { kind: "payments", title: "Payments received", body: "Every payment received into escrow in the period, with method, amount, Zareguzo fee, traveller share, and whether it was later released or refunded." },
  { kind: "payouts", title: "Traveller payouts", body: "Every payment released to a traveller in the period: the amount to pay, the fee kept, and the traveller's payout account details." },
] as const;

export default async function ExportsPage({ searchParams }: PageProps<"/admin/exports">) {
  const sp = await searchParams;
  const today = todayIso();
  const list = presets(today);
  const one = (k: string) => (typeof sp[k] === "string" && DAY.test(sp[k] as string) ? (sp[k] as string) : undefined);
  const from = one("from") ?? list[0].from;
  const to = one("to") ?? today;

  return (
    <>
      <PageTitle
        title="Exports"
        hint="Download spreadsheets (CSV) for bookkeeping and tax returns. They open in Excel, Google Sheets and Numbers. Dates and times are in UTC."
      />

      <form method="get" action="/api/admin/exports" className="mt-5 rounded-card border border-line bg-surface p-4 sm:p-5">
        <fieldset>
          <legend className="text-base font-bold">1. Choose the period</legend>
          <ul className="mt-3 flex flex-wrap gap-2">
            {list.map((p) => {
              const active = p.from === from && p.to === to;
              return (
                <li key={p.label}>
                  <a
                    href={`/admin/exports?from=${p.from}&to=${p.to}`}
                    aria-current={active ? "true" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
                      active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-white hover:border-brand-500"
                    }`}
                  >
                    {p.label}
                  </a>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:max-w-lg">
            <div>
              <label htmlFor="from" className="field-label">From</label>
              <input id="from" name="from" type="date" required defaultValue={from} max={today} className="field-input" />
            </div>
            <div>
              <label htmlFor="to" className="field-label">To (included)</label>
              <input id="to" name="to" type="date" required defaultValue={to} className="field-input" />
            </div>
          </div>
        </fieldset>

        <fieldset className="mt-6">
          <legend className="text-base font-bold">2. Download</legend>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {EXPORTS.map((e) => (
              <li key={e.kind} className="flex flex-col rounded-card border border-line bg-white p-4">
                <h2 className="font-bold">{e.title}</h2>
                <p className="mt-1 flex-1 text-sm text-ink-muted">{e.body}</p>
                <button type="submit" name="kind" value={e.kind} className="btn-secondary mt-3 w-full sm:w-auto">
                  <Download aria-hidden className="h-4 w-4" /> Download CSV
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      </form>

      <section className="mt-6 rounded-card border border-line bg-surface p-4 text-sm text-ink-muted sm:p-5">
        <h2 className="font-bold text-ink">How the dates work</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><strong className="text-ink">Bookings</strong> are included by the day they were made.</li>
          <li><strong className="text-ink">Payments received</strong> by the day the money was marked as received into escrow.</li>
          <li><strong className="text-ink">Payouts</strong> by the day escrow was released to the traveller.</li>
          <li>Amounts are in each booking&apos;s own currency and are never converted. Fees count as earned when a payment is released.</li>
          <li>Each download is recorded in the audit log. The files contain names, emails and bank details, so store them securely.</li>
        </ul>
      </section>
    </>
  );
}
