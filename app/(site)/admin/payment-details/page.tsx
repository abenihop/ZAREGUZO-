import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/admin/ui";
import { PaymentAccountForm } from "@/components/admin/PaymentAccountForm";

export const metadata: Metadata = { title: "Payment details" };

const METHOD = { bank_transfer: "Bank transfer", telebirr: "telebirr", cash: "Cash at a hub" } as const;

export default async function PaymentDetailsPage() {
  const supabase = await createClient();
  const { data: accounts } = await supabase.from("payment_accounts").select("*").order("method").order("sort_order").order("label");

  return (
    <>
      <PageTitle
        title="Payment details"
        hint="Where senders pay while payments are manual. Active details that match a booking's currency (or 'Any currency') appear on the booking page and in the payment email. Every change is recorded in the audit log."
      />
      {!accounts?.some((a) => a.active) && (
        <p className="mt-4 rounded-card border border-warning/30 bg-warning-bg p-4 text-sm font-medium">
          No active payment details yet. Until you add some, senders are told “We’ll email you our account details within 1 working hour”, and your team must send them by hand.
        </p>
      )}
      <div className="mt-6 space-y-3">
        {(accounts ?? []).map((a) => (
          <details key={a.id} className="rounded-card border border-line bg-white">
            <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
              <span className="font-bold">{a.label}</span>
              <span className="text-sm text-ink-muted">
                {METHOD[a.method]} · {a.currency ?? "Any currency"}
              </span>
              <span className={`ml-auto ${a.active ? "badge-success" : "badge-warning"}`}>{a.active ? "active" : "hidden"}</span>
            </summary>
            <div className="border-t border-line p-4">
              <PaymentAccountForm account={a} />
            </div>
          </details>
        ))}
      </div>
      <section className="mt-8 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-extrabold">Add payment details</h2>
        <div className="mt-3">
          <PaymentAccountForm />
        </div>
      </section>
    </>
  );
}
