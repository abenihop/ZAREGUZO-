import "server-only";
import { headers } from "next/headers";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { nowMs, todayIso } from "@/lib/format";

type Check = { label: string; ok: boolean | "info"; detail: string };

/**
 * Production readiness at a glance, for admins: which settings are in place
 * and whether email and the daily ID-deletion job are working. Shows only
 * yes/no and counts, never the values of secrets.
 */
export async function SetupCheck() {
  const env = process.env;
  const appUrl = env.NEXT_PUBLIC_APP_URL ?? "";
  // The address people actually use, so a "www" mismatch is caught.
  const servedHost = (await headers()).get("host") ?? "";
  const push = await createAdminClient().rpc("push_health").then((r) => r.data ?? null, () => null);
  let appHost = "";
  try {
    appHost = appUrl ? new URL(appUrl).host : "";
  } catch {
    appHost = "";
  }
  const isPreview = servedHost.endsWith(".vercel.app");
  const supabase = await createClient();
  const today = todayIso();

  let serviceRoleWorks = false;
  try {
    const { error } = await createAdminClient().from("hubs").select("id", { head: true, count: "exact" });
    serviceRoleWorks = !error;
  } catch {
    serviceRoleWorks = false;
  }

  const weekAgo = new Date(nowMs() - 7 * 864e5).toISOString();
  const [{ data: lastEmail }, { count: failedEmails }, { count: overdueKyc }, { data: payTo }] = await Promise.all([
    supabase.from("email_logs").select("status, created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("email_logs").select("id", { head: true, count: "exact" }).eq("status", "failed").gte("created_at", weekAgo),
    supabase.from("kyc_documents").select("id", { head: true, count: "exact" }).is("deleted_at", null).lt("delete_after", today),
    supabase.from("payment_accounts").select("method").eq("active", true),
  ]);
  const payMethods = [...new Set((payTo ?? []).map((r) => r.method))];

  const sender = env.EMAIL_FROM ?? "Zareguzo <noreply@zareguzo.site>";
  const checks: Check[] = [
    { label: "Supabase service key", ok: serviceRoleWorks, detail: serviceRoleWorks ? "Set and working" : "Missing or wrong: SUPABASE_SERVICE_ROLE_KEY" },
    {
      label: "Site address",
      ok: appUrl.startsWith("https://") && !appUrl.includes("localhost") && (isPreview || appHost === servedHost),
      detail: !appUrl
        ? "Missing: NEXT_PUBLIC_APP_URL (email links will point to localhost)"
        : !isPreview && appHost && appHost !== servedHost
          ? `NEXT_PUBLIC_APP_URL is ${appUrl}, but this site is served at https://${servedHost}. Email links must match, then redeploy.`
          : appUrl,
    },
    { label: "Email key", ok: Boolean(env.RESEND_API_KEY), detail: env.RESEND_API_KEY ? "RESEND_API_KEY is set" : "Missing: RESEND_API_KEY" },
    { label: "Email sender", ok: /@zareguzo\.site>?$/.test(sender), detail: sender },
    {
      label: "Email delivery",
      ok: lastEmail ? lastEmail.status === "sent" && !failedEmails : "info",
      detail: lastEmail
        ? `Last email ${lastEmail.status}; ${failedEmails ?? 0} failed in the last 7 days (see Emails)`
        : "No emails sent yet. Send a test from Emails.",
    },
    {
      label: "Text reminders",
      ok: "info",
      detail:
        env.TEXT_PROVIDER === "twilio"
          ? `Provider: Twilio (SMS ${env.TWILIO_SMS_FROM ? "ready" : "missing TWILIO_SMS_FROM"}, WhatsApp ${env.TWILIO_WHATSAPP_FROM ? "ready" : "missing TWILIO_WHATSAPP_FROM"})`
          : env.TEXT_PROVIDER === "console"
            ? "TEXT_PROVIDER=console: texts are only printed in the server log (testing)"
            : "Not connected yet: members can opt in, and texts are logged as skipped. See docs/text-messages-handoff.md",
    },
    { label: "Daily ID deletion job", ok: Boolean(env.CRON_SECRET), detail: env.CRON_SECRET ? "CRON_SECRET is set" : "Missing: CRON_SECRET, so ID files are not deleted after 30 days" },
    {
      label: "Overdue ID files",
      ok: !overdueKyc,
      detail: overdueKyc ? `${overdueKyc} ID file(s) past their deletion date: check the cron job in Vercel` : "None",
    },
    {
      label: "Payment details",
      ok: payMethods.includes("bank_transfer") || payMethods.includes("telebirr"),
      detail: payMethods.length
        ? `Shown to senders for: ${payMethods.join(", ").replace("bank_transfer", "bank transfer")}`
        : "None yet: add your bank or telebirr details under Payment details, or staff must email them by hand",
    },
    {
      label: "Error monitoring",
      ok: Boolean(env.NEXT_PUBLIC_SENTRY_DSN),
      detail: env.NEXT_PUBLIC_SENTRY_DSN
        ? `Sentry is on${env.SENTRY_AUTH_TOKEN ? " with readable stack traces" : " (add SENTRY_AUTH_TOKEN for readable stack traces)"}. Use "Send a test error" below to check.`
        : "Not connected: add NEXT_PUBLIC_SENTRY_DSN (see docs/deployment.md, Error monitoring)",
    },
    {
      label: "Phone notifications",
      ok: push ? (push.pg_net ? true : push.devices ? false : "info") : "info",
      detail: !push
        ? "Status unavailable (database update not applied yet?)"
        : !push.pg_net
          ? "The database can't call the website (pg_net is off), so alerts only go out with the 15-minute job. Turn on pg_net in Supabase → Database → Extensions."
          : `${push.members} member(s) on ${push.devices} phone(s)${push.last_sent ? `, last sent ${new Date(push.last_sent).toLocaleString("en-GB", { timeZone: "Europe/London" })}` : ""}. Members turn them on under Dashboard → Notifications.`,
    },
    {
      label: "Payments",
      ok: "info",
      detail: `${env.PAYMENT_PROVIDER ?? "manual"} provider, ${env.PLATFORM_FEE_PERCENT ?? 10}% fee. Live gateways: see docs/payments-handoff.md`,
    },
  ];

  const problems = checks.filter((c) => c.ok === false).length;
  return (
    <section className="mt-6 rounded-card border border-line bg-white p-4" aria-labelledby="setup-check">
      <h2 id="setup-check" className="h3-card">
        Setup check{" "}
        <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${problems ? "bg-warning-bg text-warning" : "bg-success-bg text-success"}`}>
          {problems ? `${problems} to fix` : "All good"}
        </span>
      </h2>
      <ul className="mt-3 grid gap-2 md:grid-cols-2">
        {checks.map((c) => (
          <li key={c.label} className="flex items-start gap-2 text-sm">
            {c.ok === "info" ? (
              <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-info" />
            ) : c.ok ? (
              <CircleCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            ) : (
              <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            )}
            <span className="min-w-0 break-words">
              <span className="font-semibold">{c.label}:</span> <span className="text-ink-muted">{c.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      {env.NEXT_PUBLIC_SENTRY_DSN && (
        <p className="mt-3 text-sm">
          <a href="/api/admin/test-error" target="_blank" rel="noopener" className="font-semibold text-brand-600 hover:underline" data-testid="sentry-test">
            Send a test error
          </a>{" "}
          <span className="text-ink-muted">opens an error page in a new tab; the report should appear in Sentry within a minute.</span>
        </p>
      )}
    </section>
  );
}
