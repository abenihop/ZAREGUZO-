import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/admin/ui";
import { CityNotifyButton } from "@/components/admin/CityNotifyButton";
import { formatDate } from "@/lib/format";
import { routeFor, routeHref } from "@/lib/routes-data";

export const metadata: Metadata = { title: "City requests" };

const daysAgo = (days: number) => new Date(Date.now() - days * 864e5).toISOString();

type Group = { key: string; from: string; to: string; people: number; latest: string; first: string; emails: string[] };

export default async function CityRequestsPage() {
  const supabase = await createClient();
  const since = daysAgo(90);
  const [{ data: waiting }, { data: opened }, { count: week }] = await Promise.all([
    supabase.from("city_requests").select("from_city, to_city, email, created_at").is("notified_at", null).order("created_at", { ascending: false }).limit(5000),
    supabase.from("city_requests").select("from_city, to_city, notified_at").not("notified_at", "is", null).gte("notified_at", since).order("notified_at", { ascending: false }).limit(2000),
    supabase.from("city_requests").select("id", { count: "exact", head: true }).gte("created_at", daysAgo(7)),
  ]);

  const groups = new Map<string, Group>();
  for (const r of waiting ?? []) {
    const key = `${r.from_city.trim().toLowerCase()}|${r.to_city.trim().toLowerCase()}`;
    const g = groups.get(key) ?? { key, from: r.from_city, to: r.to_city, people: 0, latest: r.created_at, first: r.created_at, emails: [] };
    g.people++;
    g.emails.push(r.email);
    if (r.created_at < g.first) g.first = r.created_at;
    groups.set(key, g);
  }
  const list = [...groups.values()].sort((a, b) => b.people - a.people || b.latest.localeCompare(a.latest));

  const done = new Map<string, { route: string; people: number; at: string }>();
  for (const r of opened ?? []) {
    const k = `${r.from_city}|${r.to_city}|${r.notified_at!.slice(0, 10)}`;
    const d = done.get(k) ?? { route: `${r.from_city} → ${r.to_city}`, people: 0, at: r.notified_at! };
    d.people++;
    done.set(k, d);
  }

  return (
    <>
      <PageTitle
        title="City requests"
        hint="Visitors ask for routes we don't run yet, from the All routes page, Live Journeys and search. When you open a route, email everyone waiting: each person gets one email. Requests are deleted 90 days after that email, or after 2 years."
      />
      <dl className="mt-4 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
        {[
          ["People waiting", (waiting ?? []).length],
          ["Routes asked for", list.length],
          ["New in 7 days", week ?? 0],
        ].map(([label, value]) => (
          <div key={String(label)} className="flex flex-col-reverse rounded-card border border-line bg-surface px-3 py-3 text-center">
            <dt className="text-xs font-medium text-ink-muted sm:text-sm">{label}</dt>
            <dd className="text-2xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-8 text-lg font-extrabold">Most requested</h2>
      {list.length === 0 ? (
        <p className="mt-3 rounded-card border border-line bg-surface p-4 text-ink-muted">No one is waiting for a new route yet.</p>
      ) : (
        <ul className="mt-3 space-y-3" data-testid="city-groups">
          {list.map((g, i) => {
            const page = routeFor(g.from, g.to);
            return (
              <li key={g.key} className="rounded-card border border-line bg-white p-4" data-testid="city-group">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint-blue text-sm font-bold text-brand-600">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{g.from} <span className="text-accent-500">→</span> {g.to}</p>
                    <p className="text-sm text-ink-muted">
                      <strong className="text-ink">{g.people}</strong> {g.people === 1 ? "person" : "people"} waiting · first asked {formatDate(g.first, "en")} · latest {formatDate(g.latest, "en")}
                    </p>
                    {page && (
                      <p className="mt-1 text-sm">
                        <span className="badge-success">Route page live</span>{" "}
                        <Link href={routeHref(page)} className="font-semibold text-brand-600 hover:underline">{routeHref(page)}</Link>
                      </p>
                    )}
                  </div>
                </div>
                <details className="mt-3">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-600">Show emails</summary>
                  <p className="mt-1 break-all text-sm text-ink-muted">{g.emails.join(", ")}</p>
                </details>
                <CityNotifyButton from={g.from} to={g.to} people={g.people} suggestedLink={page ? routeHref(page) : ""} />
              </li>
            );
          })}
        </ul>
      )}

      {done.size > 0 && (
        <>
          <h2 className="mt-10 text-lg font-extrabold">Emailed in the last 90 days</h2>
          <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-white">
            {[...done.values()].map((d) => (
              <li key={d.route + d.at} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm">
                <span className="font-semibold">{d.route}</span>
                <span className="text-ink-muted">{d.people} emailed · {formatDate(d.at, "en")}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
