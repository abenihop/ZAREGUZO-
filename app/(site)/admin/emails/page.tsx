import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_TEMPLATES } from "@/lib/email";
import { EmptyRow, PageTitle, StatusBadge } from "@/components/admin/ui";
import { EmailTester } from "@/components/admin/EmailTester";
import { TextTester } from "@/components/admin/TextTester";
import { textProvider, textRemindersLive } from "@/lib/text/send";

export const metadata: Metadata = { title: "Emails" };

export default async function EmailsPage() {
  const me = await requireRole("admin");
  const supabase = await createClient();
  const [{ data: logs }, { data: texts }] = await Promise.all([
    supabase.from("email_logs").select("*").order("created_at", { ascending: false }).limit(50),
    supabase.from("text_logs").select("*").order("created_at", { ascending: false }).limit(30),
  ]);
  const { count: optedIn } = await supabase.from("users").select("id", { count: "exact", head: true }).neq("text_reminders", "off");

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
      <h2 id="texts" className="mt-10 text-lg font-extrabold">Text message reminders</h2>
      <p className="mt-1 text-sm text-ink-muted">
        {optedIn ?? 0} members have turned on text reminders. Drop-off and payment reminders are texted to them as well as emailed. Numbers are masked in this log.
      </p>
      <div className="mt-3">
        <TextTester live={textRemindersLive()} providerLabel={textProvider()?.name ?? "none connected"} />
      </div>
      <div className="mt-3">
        {(texts ?? []).length === 0 ? (
          <EmptyRow>No text messages yet.</EmptyRow>
        ) : (
          <table className="rtable">
            <thead>
              <tr>
                <th scope="col">When (UTC)</th>
                <th scope="col">Template</th>
                <th scope="col">To</th>
                <th scope="col">Channel</th>
                <th scope="col">Status</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {(texts ?? []).map((l) => (
                <tr key={l.id}>
                  <td data-label="When" className="whitespace-nowrap">{l.created_at.slice(0, 16).replace("T", " ")}</td>
                  <td data-label="Template" className="font-semibold">{l.template}</td>
                  <td data-label="To">{l.to_masked ?? "—"}</td>
                  <td data-label="Channel">{l.channel === "whatsapp" ? "WhatsApp" : "SMS"}</td>
                  <td data-label="Status"><StatusBadge status={l.status} /></td>
                  <td data-label="Note" className="break-all text-xs text-ink-muted">{l.error ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
