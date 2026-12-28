import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageTitle, Stat } from "@/components/admin/ui";
import { formatDateTime, nowMs } from "@/lib/format";
import { TOPIC_LABEL, bookingRef } from "@/lib/support/topics";
import type { SupportStatus } from "@/types/database";

export const metadata: Metadata = { title: "Support" };

const FILTERS = [
  ["open", "Waiting for us"],
  ["answered", "Answered"],
  ["closed", "Closed"],
  ["all", "All"],
] as const;
const BADGE: Record<SupportStatus, string> = { open: "badge-warning", answered: "badge-info", closed: "badge-success" };
const LABEL: Record<SupportStatus, string> = { open: "Waiting for us", answered: "Answered", closed: "Closed" };

export default async function AdminSupportPage({ searchParams }: PageProps<"/admin/support">) {
  const sp = await searchParams;
  const filter = typeof sp.status === "string" && FILTERS.some(([k]) => k === sp.status) ? sp.status : "open";
  const supabase = await createClient();
  let q = supabase.from("support_tickets").select("*").limit(200);
  // Waiting requests: oldest first, so nobody waits longest. Others: newest first.
  q = filter === "open" ? q.order("last_message_at", { ascending: true }) : q.order("last_message_at", { ascending: false });
  if (filter !== "all") q = q.eq("status", filter as SupportStatus);
  const dayAgo = new Date(nowMs() - 86400000).toISOString();
  const [{ data: rows }, { count: waiting }, { count: late }, { count: answered }] = await Promise.all([
    q,
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open").lt("last_message_at", dayAgo),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "answered"),
  ]);
  const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
  const { data: users } = ids.length ? await supabase.from("users").select("id, full_name").in("id", ids) : { data: [] };
  const names = new Map((users ?? []).map((u) => [u.id, u.full_name]));

  return (
    <>
      <PageTitle title="Support requests" hint="Members ask for help from their dashboard or a booking. Each new request and reply is also emailed to info@zareguzo.site. Reply here so the member is emailed and the conversation stays with their account." />
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Waiting for us" value={waiting ?? 0} href="/admin/support?status=open" />
        <Stat label="Waiting over 24 hours" value={late ?? 0} tone={late ? "danger" : undefined} href="/admin/support?status=open" />
        <Stat label="Answered, waiting for member" value={answered ?? 0} href="/admin/support?status=answered" />
      </div>
      <nav aria-label="Filter" className="mt-6 flex flex-wrap gap-2">
        {FILTERS.map(([k, label]) => (
          <Link key={k} href={`/admin/support?status=${k}`} className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${filter === k ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {(rows ?? []).length === 0 ? (
        <p className="mt-6 rounded-card border border-line bg-surface p-4 text-ink-muted">No requests here.</p>
      ) : (
        <ul className="mt-6 space-y-3" data-testid="support-inbox">
          {(rows ?? []).map((r) => {
            const old = r.status === "open" && r.last_message_at < dayAgo;
            return (
              <li key={r.id}>
                <Link href={`/admin/support/${r.id}`} className="card flex flex-col gap-1 bg-white px-4 py-3 hover:border-brand-500 sm:flex-row sm:items-center sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold break-words">{r.subject}</p>
                    <p className="text-sm text-ink-muted">
                      {r.reference} · {TOPIC_LABEL[r.topic]} · {names.get(r.user_id) ?? "Member"}
                      {r.match_id && ` · ${bookingRef(r.match_id)}`}
                    </p>
                  </div>
                  <p className={`text-sm ${old ? "font-bold text-danger" : "text-ink-muted"}`}>{formatDateTime(r.last_message_at, "en")}</p>
                  <span className={BADGE[r.status]}>{LABEL[r.status]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
