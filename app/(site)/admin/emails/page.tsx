import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_TEMPLATES } from "@/lib/email";
import { EmptyRow, PageTitle, StatusBadge } from "@/components/admin/ui";
import { EmailTester } from "@/components/admin/EmailTester";

export const metadata: Metadata = { title: "Emails" };

export default async function EmailsPage() {
  const me = await requireRole("admin");
  const supabase = await createClient();
  const { data: logs } = await supabase.from("email_logs").select("*").order("created_at", { ascending: false }).limit(50);

  return (
    <>
      <PageTitle title="Emails" hint="Send any template with sample data to check Resend and the wording in both languages." />
      <div className="mt-5">
        <EmailTester templates={EMAIL_TEMPLATES} defaultTo={me.profile.email} />
      </div>
      <h2 className="mt-8 text-lg font-extrabold">Last 50 emails</h2>
      <div className="mt-3">
        {(logs ?? []).length === 0 ? (
          <EmptyRow>No emails sent yet.</EmptyRow>
        ) : (
          <table className="rtable">
            <thead>
              <tr>
                <th scope="col">When (UTC)</th>
                <th scope="col">Template</th>
                <th scope="col">To</th>
                <th scope="col">Status</th>
                <th scope="col">Error</th>
              </tr>
            </thead>
            <tbody>
              {(logs ?? []).map((l) => (
                <tr key={l.id}>
                  <td data-label="When" className="whitespace-nowrap">{l.created_at.slice(0, 16).replace("T", " ")}</td>
                  <td data-label="Template" className="font-semibold">{l.template}</td>
                  <td data-label="To" className="break-all">{l.to_email}</td>
                  <td data-label="Status"><StatusBadge status={l.status} /></td>
                  <td data-label="Error" className="break-all text-xs text-ink-muted">{l.error ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
