import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageTitle, Stat } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Analytics" };

type Summary = {
  days: number;
  pageviews: number;
  visitors: number;
  daily: { day: string; visitors: number; pageviews: number }[];
  pages: { path: string; views: number; visitors: number }[];
  routes: { path: string; views: number }[];
  referrers: { source: string; visits: number }[];
  devices: { device: string; visits: number }[];
  countries: { country: string; visits: number }[];
  languages: { locale: string; visits: number }[];
  funnel: Record<"visitors" | "signup_page" | "signups" | "kyc" | "items" | "trips" | "bookings" | "paid", number>;
};

const RANGES = [7, 30, 90] as const;
const nf = new Intl.NumberFormat("en-GB");
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const pct = (n: number, of: number) => (of > 0 ? `${Math.round((n / of) * 100)}%` : "—");

/** Daily unique visitors: one series, so one brand colour and no legend; hover any bar for its numbers. */
function DailyChart({ daily }: { daily: Summary["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.visitors));
  return (
    <figure className="card p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-bold">Visitors per day</span>
        <span className="text-xs text-ink-muted">Hover or tap a bar for the numbers</span>
      </figcaption>
      <div className="relative mt-4 h-48">
        <span className="absolute -top-1 left-0 text-xs text-ink-muted">{nf.format(max)}</span>
        <div aria-hidden className="absolute inset-x-0 top-1 border-t border-dashed border-line" />
        <div className="absolute inset-x-0 bottom-0 border-t border-line" />
        <ol className="absolute inset-0 top-4 flex items-end gap-[2px]" aria-label="Visitors per day">
          {daily.map((d) => (
            <li key={d.day} className="group relative flex h-full flex-1 items-end" tabIndex={0}>
              <span
                className="block w-full rounded-t bg-brand-500 transition-colors group-hover:bg-brand-600 group-focus:bg-brand-600"
                style={{ height: `${d.visitors ? Math.max(2, (d.visitors / max) * 100) : 0}%` }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white shadow group-hover:block group-focus:block">
                {dayLabel(d.day)}: {nf.format(d.visitors)} visitors · {nf.format(d.pageviews)} page views
              </span>
              <span className="sr-only">
                {dayLabel(d.day)}: {d.visitors} visitors, {d.pageviews} page views
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-1 flex justify-between text-xs text-ink-muted">
        <span>{daily[0] && dayLabel(daily[0].day)}</span>
        <span>{daily.at(-1) && dayLabel(daily.at(-1)!.day)}</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-brand-600">Show as a table</summary>
        <table className="rtable mt-2">
          <thead>
            <tr><th scope="col">Day</th><th scope="col">Visitors</th><th scope="col">Page views</th></tr>
          </thead>
          <tbody>
            {[...daily].reverse().map((d) => (
              <tr key={d.day}>
                <td data-label="Day">{dayLabel(d.day)}</td>
                <td data-label="Visitors">{nf.format(d.visitors)}</td>
                <td data-label="Page views">{nf.format(d.pageviews)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** A ranked list with a thin bar showing each row's share. */
function BarList({ title, rows, empty }: { title: string; rows: { label: string; value: number; sub?: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card p-4">
      <h2 className="font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((r) => (
            <li key={r.label} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate" title={r.label}>{r.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {nf.format(r.value)}
                  {r.sub && <span className="ml-1 font-normal text-ink-muted">{r.sub}</span>}
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-line/60">
                <div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${(r.value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  const sp = await searchParams;
  const days = RANGES.find((r) => String(r) === sp.days) ?? 30;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("analytics_summary", { p_days: days });
  const s = data as unknown as Summary | null;

  return (
    <>
      <PageTitle title="Analytics" hint="Cookieless visitor counts. No IP addresses are stored, and a visitor can't be followed from one day to the next." />
      <nav aria-label="Date range" className="mt-4 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <Link
            key={r}
            href={`/admin/analytics?days=${r}`}
            aria-current={r === days ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${r === days ? "border-brand-500 bg-info-bg text-brand-600" : "border-line bg-white"}`}
          >
            Last {r} days
          </Link>
        ))}
      </nav>

      {error || !s ? (
        <p className="mt-6 text-danger">Couldn&apos;t load analytics: {error?.message ?? "no data"}</p>
      ) : (
        <>
          <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Visitors (per day, added up)" value={nf.format(s.visitors)} />
            <Stat label="Page views" value={nf.format(s.pageviews)} />
            <Stat label="Sign-ups" value={nf.format(s.funnel.signups)} />
            <Stat label="Bookings" value={nf.format(s.funnel.bookings)} />
          </dl>

          <div className="mt-6">
            <DailyChart daily={s.daily} />
          </div>

          <section className="card mt-6 p-4">
            <h2 className="font-bold">From visit to payment</h2>
            <p className="mt-1 text-sm text-ink-muted">Each step as a share of visitors in the period.</p>
            <ul className="mt-3 space-y-2">
              {(
                [
                  ["Visitors", s.funnel.visitors],
                  ["Opened the sign-up page", s.funnel.signup_page],
                  ["Signed up", s.funnel.signups],
                  ["Submitted ID", s.funnel.kyc],
                  ["Posted an item", s.funnel.items],
                  ["Posted a trip", s.funnel.trips],
                  ["Booked a traveller", s.funnel.bookings],
                  ["Paid into escrow", s.funnel.paid],
                ] as const
              ).map(([label, n]) => (
                <li key={label} className="text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span>{label}</span>
                    <span className="font-semibold tabular-nums">
                      {nf.format(n)} <span className="font-normal text-ink-muted">{pct(n, s.funnel.visitors)}</span>
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-line/60">
                    <div className="h-2 rounded-full bg-brand-500" style={{ width: s.funnel.visitors ? `${Math.min(100, (n / s.funnel.visitors) * 100)}%` : "0%" }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <BarList title="Top pages" rows={s.pages.map((p) => ({ label: p.path, value: p.views, sub: `${nf.format(p.visitors)} ${p.visitors === 1 ? "visitor" : "visitors"}` }))} empty="No page views yet." />
            <BarList title="Route pages" rows={s.routes.map((r) => ({ label: r.path.replace("/routes/", "").replace(/-/g, " "), value: r.views }))} empty="No route page views yet." />
            <BarList title="Where visitors come from" rows={s.referrers.map((r) => ({ label: r.source, value: r.visits }))} empty="No visits yet." />
            <BarList title="Countries" rows={s.countries.map((c) => ({ label: c.country === "??" ? "Unknown" : c.country, value: c.visits }))} empty="No visits yet." />
            <BarList title="Devices" rows={s.devices.map((d) => ({ label: d.device[0].toUpperCase() + d.device.slice(1), value: d.visits }))} empty="No visits yet." />
            <BarList title="Site language" rows={s.languages.map((l) => ({ label: l.locale === "am" ? "Amharic (አማርኛ)" : "English", value: l.visits }))} empty="No visits yet." />
          </div>
        </>
      )}
    </>
  );
}
