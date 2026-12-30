import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { EmptyRow, PageTitle, Pager, Stat, StatusBadge } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Referrals" };
const PAGE = 50;

type U = { id: string; full_name: string; email: string; kyc_status: string };

export default async function ReferralsPage({ searchParams }: PageProps<"/admin/referrals">) {
  const sp = await searchParams;
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : 1) || 1);
  const supabase = await createClient();

  const [{ data: recent }, { data: allRefs }] = await Promise.all([
    supabase.from("referrals").select("*").order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE),
    supabase.from("referrals").select("referrer_id, referred_id").limit(10000),
  ]);
  const rows = (recent ?? []).slice(0, PAGE);
  const all = allRefs ?? [];

  // Who has a paid booking (as sender or traveller): counts as "booked".
  const referredIds = [...new Set(all.map((r) => r.referred_id))];
  const booked = new Set<string>();
  for (let i = 0; i < referredIds.length; i += 200) {
    const ids = referredIds.slice(i, i + 200);
    const { data } = await supabase
      .from("matches")
      .select("sender_id, traveler_id")
      .not("status", "in", "(pending_traveller_approval,pending_payment,cancelled)")
      .or(`sender_id.in.(${ids.join(",")}),traveler_id.in.(${ids.join(",")})`);
    for (const m of data ?? []) { booked.add(m.sender_id); booked.add(m.traveler_id); }
  }

  const userIds = [...new Set([...all.map((r) => r.referrer_id), ...referredIds])];
  const users = new Map<string, U>();
  for (let i = 0; i < userIds.length; i += 200) {
    const { data } = await supabase.from("users").select("id, full_name, email, kyc_status").in("id", userIds.slice(i, i + 200));
    for (const u of data ?? []) users.set(u.id, u);
  }

  const top = [...all.reduce((m, r) => {
    const e = m.get(r.referrer_id) ?? { joined: 0, verified: 0, booked: 0 };
    e.joined++;
    if (users.get(r.referred_id)?.kyc_status === "approved") e.verified++;
    if (booked.has(r.referred_id)) e.booked++;
    return m.set(r.referrer_id, e);
  }, new Map<string, { joined: number; verified: number; booked: number }>())].sort((a, b) => b[1].joined - a[1].joined).slice(0, 20);

  const person = (id: string) => {
    const u = users.get(id);
    return (
      <Link href={`/admin/users/${id}`} className="inline-flex min-h-11 flex-col justify-center font-semibold text-brand-600">
        {u?.full_name || "(no name)"}
        <span className="break-all text-xs font-normal text-ink-muted">{u?.email}</span>
      </Link>
    );
  };

  return (
    <>
      <PageTitle title="Referrals" hint="Who invited whom through members' personal invite links. No rewards are given yet." />

      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="People invited" value={all.length} />
        <Stat label="ID-verified" value={all.filter((r) => users.get(r.referred_id)?.kyc_status === "approved").length} />
        <Stat label="Made a paid booking" value={all.filter((r) => booked.has(r.referred_id)).length} />
        <Stat label="Members who invited" value={new Set(all.map((r) => r.referrer_id)).size} />
      </dl>

      <h2 className="h3-card mt-8">Top inviters</h2>
      <div className="mt-3">
        {top.length === 0 ? (
          <EmptyRow>Nobody has joined through an invite link yet.</EmptyRow>
        ) : (
          <table className="rtable">
            <thead>
              <tr><th scope="col">Member</th><th scope="col">Joined</th><th scope="col">ID-verified</th><th scope="col">Paid booking</th></tr>
            </thead>
            <tbody>
              {top.map(([id, s]) => (
                <tr key={id}>
                  <td data-label="">{person(id)}</td>
                  <td data-label="Joined">{s.joined}</td>
                  <td data-label="ID-verified">{s.verified}</td>
                  <td data-label="Paid booking">{s.booked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <h2 className="h3-card mt-8">Who invited whom</h2>
      <div className="mt-3">
        {rows.length === 0 ? (
          <EmptyRow>No referrals yet.</EmptyRow>
        ) : (
          <table className="rtable">
            <thead>
              <tr><th scope="col">New member</th><th scope="col">Invited by</th><th scope="col">Code</th><th scope="col">ID check</th><th scope="col">Paid booking</th><th scope="col">Joined</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.referred_id}>
                  <td data-label="">{person(r.referred_id)}</td>
                  <td data-label="Invited by">{person(r.referrer_id)}</td>
                  <td data-label="Code" className="font-mono">{r.code}</td>
                  <td data-label="ID check"><StatusBadge status={users.get(r.referred_id)?.kyc_status ?? "not_submitted"} /></td>
                  <td data-label="Paid booking">{booked.has(r.referred_id) ? "Yes" : "Not yet"}</td>
                  <td data-label="Joined">{formatDate(r.created_at.slice(0, 10), "en", false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} hasMore={(recent?.length ?? 0) > PAGE} params={{}} />
      </div>
    </>
  );
}
