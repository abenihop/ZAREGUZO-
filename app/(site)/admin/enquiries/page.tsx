import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/admin/ui";
import { EnquiryActions } from "@/components/admin/EnquiryActions";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Business enquiries" };

const FILTERS = [
  ["open", "New and contacted"],
  ["new", "New"],
  ["contacted", "Contacted"],
  ["closed", "Closed"],
  ["all", "All"],
] as const;
const FREQ = { one_off: "One-off", monthly: "A few times a month", weekly: "Every week", daily: "Most days" } as const;
const BADGE = { new: "badge-warning", contacted: "badge-info", closed: "badge-success" } as const;

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  const sp = await searchParams;
  const filter = typeof sp.status === "string" && FILTERS.some(([k]) => k === sp.status) ? sp.status : "open";
  const supabase = await createClient();
  let q = supabase.from("business_enquiries").select("*").order("created_at", { ascending: false }).limit(200);
  if (filter === "open") q = q.in("status", ["new", "contacted"]);
  else if (filter !== "all") q = q.eq("status", filter as "new" | "contacted" | "closed");
  const [{ data: rows }, { count: fresh }] = await Promise.all([
    q,
    supabase.from("business_enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);

  return (
    <>
      <PageTitle title="Business enquiries" hint="Sent from the For Business page. Each one is also emailed to info@zareguzo.site. Reply by email, then mark it contacted. Enquiries are deleted after 2 years." />
      <p className="mt-2 font-semibold">{fresh ?? 0} new</p>
      <nav aria-label="Filter" className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map(([k, label]) => (
          <Link key={k} href={`/admin/enquiries?status=${k}`} className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${filter === k ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {(rows ?? []).length === 0 ? (
        <p className="mt-6 rounded-card border border-line bg-surface p-4 text-ink-muted">No enquiries here yet.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {(rows ?? []).map((r) => (
            <details key={r.id} id={r.id} className="scroll-mt-24 rounded-card border border-line bg-white" open={r.status === "new"}>
              <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                <span className="font-bold">{r.company}</span>
                <span className="text-sm text-ink-muted">{r.contact_name} · {formatDateTime(r.created_at, "en")}</span>
                <span className={`ml-auto ${BADGE[r.status]}`}>{r.status}</span>
              </summary>
              <div className="grid gap-4 border-t border-line p-4 lg:grid-cols-2">
                <dl className="grid gap-2 text-sm">
                  <div><dt className="text-ink-muted">Email</dt><dd><a href={`mailto:${r.email}?subject=${encodeURIComponent("Your Zareguzo enquiry")}`} className="inline-flex min-h-11 items-center break-all font-semibold text-brand-600">{r.email}</a></dd></div>
                  {r.phone && <div><dt className="text-ink-muted">Phone</dt><dd><a href={`tel:${r.phone}`} className="inline-flex min-h-11 items-center font-semibold text-brand-600">{r.phone}</a></dd></div>}
                  {r.country && <div><dt className="text-ink-muted">Country</dt><dd>{r.country}</dd></div>}
                  {r.routes && <div><dt className="text-ink-muted">Routes</dt><dd>{r.routes}</dd></div>}
                  {r.frequency && <div><dt className="text-ink-muted">How often</dt><dd>{FREQ[r.frequency]}</dd></div>}
                  {r.items && <div><dt className="text-ink-muted">What they send</dt><dd>{r.items}</dd></div>}
                  {r.message && <div><dt className="text-ink-muted">Message</dt><dd className="whitespace-pre-line">{r.message}</dd></div>}
                  {r.handled_at && <div><dt className="text-ink-muted">Last updated</dt><dd>{formatDateTime(r.handled_at, "en")}</dd></div>}
                </dl>
                <EnquiryActions id={r.id} status={r.status} notes={r.admin_notes} />
              </div>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
