import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMatch } from "@/lib/matches";
import { formatKg, formatMoney } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { PageTitle, StatusBadge } from "@/components/admin/ui";
import { ResolveDispute } from "@/components/admin/ResolveDispute";

export const metadata: Metadata = { title: "Dispute" };
const when = (iso: string) => iso.slice(0, 16).replace("T", " ") + " UTC";

export default async function DisputeDetail({ params }: PageProps<"/admin/disputes/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: d } = await supabase.from("disputes").select("*").eq("id", id).maybeSingle();
  if (!d) notFound();

  const [full, { data: messages }, { data: signed }] = await Promise.all([
    getMatch(d.match_id),
    supabase.from("messages").select("*").eq("match_id", d.match_id).order("sent_at").limit(200),
    d.evidence_urls.length ? supabase.storage.from("dispute-evidence").createSignedUrls(d.evidence_urls, 600) : Promise.resolve({ data: [] }),
  ]);
  if (!full) notFound();
  const m = { ...full.match, handovers: full.handovers };
  const nameOf = (uid: string | null) => (uid === m.sender_id ? `${m.senderName} (sender)` : uid === m.traveler_id ? `${m.travellerName} (traveller)` : "Zareguzo");
  const resolved = !["open", "under_review"].includes(d.status);

  return (
    <>
      <Link href="/admin/disputes" className="btn-ghost text-sm">← Dispute Centre</Link>
      <PageTitle title={`Dispute · ${ManualPaymentProvider.referenceFor(m.id)}`}>
        <StatusBadge status={d.status} />
      </PageTitle>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-6">
          <section className="rounded-card border border-line bg-white p-4">
            <h2 className="font-extrabold">What was reported</h2>
            <p className="mt-1 text-sm text-ink-muted">By {nameOf(d.raised_by_user_id)} · {when(d.opened_at)}</p>
            <p className="mt-3 whitespace-pre-wrap">{d.reason}</p>
          </section>

          <section className="rounded-card border border-line bg-white p-4">
            <h2 className="font-extrabold">Evidence ({d.evidence_urls.length})</h2>
            {d.evidence_urls.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">No files were attached.</p>
            ) : (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {(signed ?? []).map((s, i) =>
                  !s.signedUrl ? (
                    <li key={i} className="text-sm text-ink-muted">File no longer available (deleted 90 days after resolution).</li>
                  ) : s.path?.toLowerCase().endsWith(".pdf") ? (
                    <li key={i}><a href={s.signedUrl} target="_blank" rel="noreferrer" className="btn-secondary w-full">Open PDF {i + 1} <ExternalLink aria-hidden className="h-4 w-4" /></a></li>
                  ) : (
                    <li key={i}>
                      <a href={s.signedUrl} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage */}
                        <img src={s.signedUrl} alt={`Evidence ${i + 1}`} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
                      </a>
                    </li>
                  ),
                )}
              </ul>
            )}
          </section>

          <section className="rounded-card border border-line bg-white p-4">
            <h2 className="font-extrabold">Booking</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-ink-muted">Route</dt><dd className="font-semibold">{m.trip ? `${m.trip.departure_city} → ${m.trip.destination_city}` : "—"}</dd></div>
              <div><dt className="text-ink-muted">Item</dt><dd>{m.item?.description ?? "—"}</dd></div>
              <div><dt className="text-ink-muted">Weight · price</dt><dd>{formatKg(m.agreed_weight_kg)} kg · {formatMoney(m.agreed_price, m.currency, "en")}</dd></div>
              <div><dt className="text-ink-muted">Payment</dt><dd>{m.payment ? <StatusBadge status={m.payment.status} /> : "—"}</dd></div>
              <div className="sm:col-span-2">
                <dt className="text-ink-muted">Handovers</dt>
                <dd>
                  {m.handovers.length === 0
                    ? "None yet"
                    : m.handovers.map((h) => `${h.handover_type.replace("_", "-")} ${when(h.handover_at)}${h.hub_id ? " (hub)" : ""}`).join(" · ")}
                </dd>
              </div>
            </dl>
            <Link href={`/dashboard/matches/${m.id}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">Open booking →</Link>
          </section>

          <section className="rounded-card border border-line bg-white p-4">
            <h2 className="font-extrabold">Chat ({messages?.length ?? 0})</h2>
            <ol className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto">
              {(messages ?? []).map((msg) => (
                <li key={msg.id} className="rounded-lg bg-surface p-3 text-sm">
                  <p className="font-semibold">{nameOf(msg.sender_id)} <span className="font-normal text-ink-muted">· {when(msg.sent_at)}</span></p>
                  <p className="mt-1 whitespace-pre-wrap break-words">{msg.body}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-card border-2 border-line bg-surface p-4">
            <h2 className="mb-3 font-extrabold">Decision</h2>
            {resolved ? (
              <div className="space-y-2 text-sm">
                <p><StatusBadge status={d.status} /> {d.resolved_at ? when(d.resolved_at) : ""}</p>
                <p className="whitespace-pre-wrap">{d.resolution_notes}</p>
              </div>
            ) : (
              <ResolveDispute disputeId={d.id} status={d.status} />
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
