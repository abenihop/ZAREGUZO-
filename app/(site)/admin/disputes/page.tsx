import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { nowMs } from "@/lib/format";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { EmptyRow, PageTitle, StatusBadge } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Disputes" };

export default async function DisputesPage({ searchParams }: PageProps<"/admin/disputes">) {
  const sp = await searchParams;
  const resolved = sp.view === "resolved";
  const supabase = await createClient();
  const open = ["open", "under_review"] as const;
  let q = supabase.from("disputes").select("*").order("opened_at", { ascending: resolved ? false : true }).limit(50);
  q = resolved ? q.not("status", "in", `(${open.join(",")})`) : q.in("status", [...open]);
  const { data: disputes } = await q;

  const ids = [...new Set((disputes ?? []).map((d) => d.raised_by_user_id))];
  const { data: people } = ids.length ? await supabase.from("users").select("id, full_name").in("id", ids) : { data: [] };
  const hoursOpen = (iso: string) => Math.floor((nowMs() - new Date(iso).getTime()) / 3600000);

  return (
    <>
      <PageTitle title="Dispute Centre" hint="Oldest first. Escrow stays frozen while a dispute is open." />
      <div className="mt-4 flex gap-2">
        <Link href="/admin/disputes" className={!resolved ? "btn-primary px-4 text-sm" : "btn-secondary px-4 text-sm"}>Open</Link>
        <Link href="/admin/disputes?view=resolved" className={resolved ? "btn-primary px-4 text-sm" : "btn-secondary px-4 text-sm"}>Resolved</Link>
      </div>
      <div className="mt-6">
        {(disputes ?? []).length === 0 ? (
          <EmptyRow>{resolved ? "No resolved disputes yet." : "No open disputes. 🎉"}</EmptyRow>
        ) : (
          <table className="rtable">
            <thead>
              <tr>
                <th scope="col">Booking</th>
                <th scope="col">Raised by</th>
                <th scope="col">Reason</th>
                <th scope="col">Evidence</th>
                <th scope="col">Status</th>
                <th scope="col">Age</th>
              </tr>
            </thead>
            <tbody>
              {(disputes ?? []).map((d) => (
                <tr key={d.id}>
                  <td data-label="">
                    <Link href={`/admin/disputes/${d.id}`} className="inline-flex min-h-11 items-center font-mono font-bold text-brand-600">
                      {ManualPaymentProvider.referenceFor(d.match_id)}
                    </Link>
                  </td>
                  <td data-label="Raised by">{people?.find((p) => p.id === d.raised_by_user_id)?.full_name ?? "—"}</td>
                  <td data-label="Reason"><span className="line-clamp-2">{d.reason}</span></td>
                  <td data-label="Evidence">{d.evidence_urls.length} file(s)</td>
                  <td data-label="Status"><StatusBadge status={d.status} /></td>
                  <td data-label="Age">{hoursOpen(d.opened_at)} h</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
