import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { PageTitle, StatusBadge } from "@/components/admin/ui";
import { UserActions } from "@/components/admin/UserActions";
import { hasTwoStep } from "@/lib/admin/users";
import { ReviewModeration } from "@/components/admin/ReviewModeration";

export const metadata: Metadata = { title: "User" };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC" : "—");

export default async function UserDetail({ params }: PageProps<"/admin/users/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireRole("admin");
  const supabase = await createClient();
  const [{ data: u }, { data: audit }, { data: matches }, { data: reviews }] = await Promise.all([
    supabase.from("users").select("*").eq("id", id).maybeSingle(),
    supabase.from("audit_log").select("*").eq("entity_id", id).order("created_at", { ascending: false }).limit(15),
    supabase.from("matches").select("id, status, agreed_price, currency, created_at, sender_id").or(`sender_id.eq.${id},traveler_id.eq.${id}`).order("created_at", { ascending: false }).limit(10),
    supabase.from("reviews").select("id, rating, comment, created_at, hidden_at, hidden_reason").eq("reviewee_id", id).order("created_at", { ascending: false }).limit(30),
  ]);
  if (!u) notFound();
  const twoStep = u.role === "admin" ? await hasTwoStep(u.id) : false;

  const facts: [string, React.ReactNode][] = [
    ["Email", <span key="e" className="break-all">{u.email}{u.email_verified ? " ✓" : " (unverified)"}</span>],
    ["Phone", u.phone ?? "—"],
    ["Role", u.role],
    ["Country", u.country ?? "—"],
    ["Language", u.preferred_language === "am" ? "Amharic" : "English"],
    ["ID check", <StatusBadge key="k" status={u.kyc_status} />],
    ["Travel documents", `Visa ${u.visa_status_confirmed ? "✓" : "✕"} · Route document ${u.route_document_valid_confirmed ? "✓" : "✕"}`],
    ["Account", <StatusBadge key="a" status={u.account_status} />],
    ["Status reason", u.status_reason ?? "—"],
    ["Joined", when(u.created_at)],
    ["Last login", when(u.last_login_at)],
  ];

  return (
    <>
      <Link href="/admin/users" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">← All users</Link>
      <PageTitle title={u.full_name || "(no name)"} />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="space-y-6">
          <dl className="grid gap-x-6 gap-y-3 rounded-card border border-line bg-white p-4 sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-ink-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          <section>
            <h2 className="text-lg font-extrabold">Recent bookings</h2>
            <ul className="mt-2 space-y-2">
              {(matches ?? []).length === 0 && <li className="text-sm text-ink-muted">None.</li>}
              {(matches ?? []).map((m) => (
                <li key={m.id}>
                  <Link href={`/dashboard/matches/${m.id}`} className="card flex min-h-11 flex-wrap items-center gap-2 bg-white p-3 text-sm">
                    <StatusBadge status={m.status} />
                    <span>{m.sender_id === id ? "as sender" : "as traveller"}</span>
                    <span className="text-ink-muted">· {m.currency} {m.agreed_price} · {formatDate(m.created_at.slice(0, 10), "en", false)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-extrabold">Reviews received</h2>
            {u.kyc_status === "approved" && (u.role === "traveler" || u.role === "sender") && (
              <Link href={`/travellers/${id}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">Public profile →</Link>
            )}
            <ul className="mt-2 space-y-2 text-sm">
              {(reviews ?? []).length === 0 && <li className="text-ink-muted">None.</li>}
              {(reviews ?? []).map((r) => (
                <li key={r.id} className={`rounded-lg border border-line p-3 ${r.hidden_at ? "bg-danger-bg" : "bg-white"}`}>
                  <p className="font-semibold">
                    {"★".repeat(r.rating)}
                    <span className="text-line">{"★".repeat(5 - r.rating)}</span>
                    <span className="ml-2 font-normal text-ink-muted">{formatDate(r.created_at.slice(0, 10), "en", false)}</span>
                    {r.hidden_at && <span className="badge-danger ml-2">hidden</span>}
                  </p>
                  {r.comment && <p className="mt-1 whitespace-pre-line break-words">{r.comment}</p>}
                  {r.hidden_at && <p className="mt-1 text-ink-muted">Hidden: {r.hidden_reason}</p>}
                  <ReviewModeration reviewId={r.id} userId={id} hidden={Boolean(r.hidden_at)} />
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-extrabold">Audit trail</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {(audit ?? []).length === 0 && <li className="text-ink-muted">No entries.</li>}
              {(audit ?? []).map((a) => (
                <li key={a.id} className="rounded-lg border border-line bg-surface p-3">
                  <p className="font-semibold">{a.action}</p>
                  <p className="text-ink-muted">{when(a.created_at)}</p>
                </li>
              ))}
            </ul>
            <Link href={`/admin/audit?entity=${id}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">Full audit log →</Link>
          </section>
        </div>
        <aside>
          {u.role === "admin" && (
            <p className="mb-4 flex min-h-11 items-center gap-2 rounded-card border border-line bg-surface px-4 py-2 text-sm" data-testid="two-step-status">
              <span className="font-bold">Two-step login:</span>
              {twoStep ? <span className="badge-success">On</span> : <span className="badge-warning">Not set up yet</span>}
            </p>
          )}
          <h2 className="mb-3 text-lg font-extrabold">Actions</h2>
          <UserActions userId={u.id} status={u.account_status} role={u.role} isSelf={u.id === me.id} twoStep={twoStep} />
        </aside>
      </div>
    </>
  );
}
