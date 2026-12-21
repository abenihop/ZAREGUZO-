import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageTitle, StatusBadge } from "@/components/admin/ui";
import { HubForm } from "@/components/admin/HubForm";

export const metadata: Metadata = { title: "Hubs" };

export default async function HubsPage() {
  const supabase = await createClient();
  const { data: hubs } = await supabase.from("hubs").select("*").order("country").order("city");
  const staffIds = [...new Set((hubs ?? []).flatMap((h) => h.staff_user_ids))];
  const { data: staff } = staffIds.length ? await supabase.from("users").select("id, email").in("id", staffIds) : { data: [] };
  const emailsFor = (ids: string[]) => ids.map((id) => staff?.find((s) => s.id === id)?.email).filter(Boolean).join(", ");

  return (
    <>
      <PageTitle title="Hubs" hint="Drop-off and collection points. Hub staff can only confirm handovers at hubs they are assigned to." />
      <div className="mt-6 space-y-3">
        {(hubs ?? []).map((h) => (
          <details key={h.id} className="group rounded-card border border-line bg-white">
            <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
              <span className="font-bold">{h.name}</span>
              <span className="text-sm text-ink-muted">{h.city}, {h.country} · {h.type === "owned_hub" ? "Zareguzo hub" : "Partner shop"} · {h.staff_user_ids.length} staff</span>
              <span className="ml-auto"><StatusBadge status={h.status} /></span>
            </summary>
            <div className="border-t border-line p-4">
              <HubForm hub={h} staffEmails={emailsFor(h.staff_user_ids)} />
            </div>
          </details>
        ))}
      </div>
      <section className="mt-8 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-extrabold">Add a hub</h2>
        <div className="mt-3">
          <HubForm />
        </div>
      </section>
    </>
  );
}
