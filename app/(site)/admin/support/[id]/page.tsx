import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/format";
import { TOPIC_LABEL, bookingRef } from "@/lib/support/topics";
import { Thread } from "@/components/support/Thread";
import { AdminSupportReply } from "@/components/support/AdminSupportReply";

export const metadata: Metadata = { title: "Support request" };

const LABEL = { open: "Waiting for us", answered: "Answered", closed: "Closed" } as const;
const BADGE = { open: "badge-warning", answered: "badge-info", closed: "badge-success" } as const;

export default async function AdminSupportTicketPage({ params }: PageProps<"/admin/support/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: tk } = await supabase.from("support_tickets").select("*").eq("id", id).maybeSingle();
  if (!tk) notFound();
  const [{ data: messages }, { data: member }, { count: others }] = await Promise.all([
    supabase.from("support_messages").select("*").eq("ticket_id", id).order("created_at"),
    supabase.from("users").select("id, full_name, email, phone, role, preferred_language, kyc_status").eq("id", tk.user_id).single(),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("user_id", tk.user_id).neq("id", id),
  ]);

  return (
    <>
      <Link href="/admin/support" className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">← All support requests</Link>
      <PageTitle title={tk.subject} />
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        <span className={BADGE[tk.status]}>{LABEL[tk.status]}</span>
        {tk.reference} · {TOPIC_LABEL[tk.topic]} · opened {formatDateTime(tk.created_at, "en")}
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Thread messages={messages ?? []} you={member?.full_name ?? "Member"} team="Zareguzo team" date={(iso) => formatDateTime(iso, "en")} />
          <AdminSupportReply ticketId={tk.id} status={tk.status} memberLanguage={member?.preferred_language === "am" ? "Amharic" : "English"} />
        </div>
        <aside className="space-y-3">
          <div className="card bg-white p-4 text-sm">
            <h2 className="font-extrabold">Member</h2>
            {member && (
              <dl className="mt-2 grid gap-1">
                <dd className="font-semibold">{member.full_name}</dd>
                <dd className="break-all text-ink-muted">{member.email}</dd>
                {member.phone && <dd className="text-ink-muted">{member.phone}</dd>}
                <dd className="text-ink-muted">{member.role} · ID check {member.kyc_status.replace(/_/g, " ")} · prefers {member.preferred_language === "am" ? "Amharic" : "English"}</dd>
              </dl>
            )}
            <Link href={`/admin/users/${tk.user_id}`} className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand-600">Open member →</Link>
            {others ? <p className="text-ink-muted">{others} other request{others === 1 ? "" : "s"} from this member</p> : null}
          </div>
          {tk.match_id && (
            <div className="card bg-white p-4 text-sm">
              <h2 className="font-extrabold">Booking</h2>
              <Link href={`/dashboard/matches/${tk.match_id}`} className="mt-1 inline-flex min-h-11 items-center font-semibold text-brand-600">{bookingRef(tk.match_id)} →</Link>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
