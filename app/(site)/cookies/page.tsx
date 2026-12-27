import type { Metadata } from "next";
import { LegalPage } from "@/components/content/Page";
import { getTranslations } from "@/lib/i18n/server";
import { cookiesAm } from "@/components/content/am/short-legal";
import { legalUpdatedAm } from "@/lib/site";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "Zareguzo uses only the cookies needed to keep you logged in and remember your language.",
};

export default async function CookiesPage() {
  const { locale } = await getTranslations();
  if (locale === "am") return <LegalPage updated={legalUpdatedAm()} {...cookiesAm()} />;
  return (
    <LegalPage
      title="Cookie Policy"
      updated={SITE.legalUpdated}
      intro={<p>Cookies are small files a website stores in your browser. Zareguzo uses only the cookies the site needs to work. We do not use advertising or tracking cookies.</p>}
      sections={[
        {
          id: "list",
          title: "Cookies we use",
          body: (
            <table>
              <thead>
                <tr><th>Cookie</th><th>Purpose</th><th>How long</th></tr>
              </thead>
              <tbody>
                <tr><td><code>sb-…-auth-token</code></td><td>Keeps you securely logged in (set by our login provider, Supabase).</td><td>Until you log out, renewed while you use the site</td></tr>
                <tr><td><code>zg_lang</code></td><td>Remembers whether you chose English or Amharic.</td><td>1 year</td></tr>
                <tr><td><code>zg-install-dismissed</code> (stored in your browser, not a cookie)</td><td>Remembers that you tapped &ldquo;Not now&rdquo; on the &ldquo;Get the Zareguzo app&rdquo; message, so we don&apos;t show it again for 30 days.</td><td>Until you clear your browser data</td></tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "consent",
          title: "Why we don’t ask for consent",
          body: (
            <p>
              These cookies are strictly necessary for the service you asked for, so UK law (the Privacy and Electronic Communications Regulations) does not require
              consent. If we ever add optional cookies, we will ask for your permission first and update this page.
            </p>
          ),
        },
        {
          id: "analytics",
          title: "Visitor statistics without cookies",
          body: (
            <p>
              We count visits to improve the site without using cookies or storing anything on your device. For each page you open we record the page, the
              website that sent you, your device type, your country and the site language. To count unique visitors we use a code made from your IP address and
              browser that changes every day, so we can&apos;t recognise you from one day to the next, and we never store your IP address. If your browser sends
              a Do Not Track or Global Privacy Control signal, we don&apos;t count your visits at all. These statistics are kept for 13 months.
            </p>
          ),
        },
        {
          id: "control",
          title: "Controlling cookies",
          body: <p>You can delete or block cookies in your browser settings. If you block the login cookie, you will not be able to log in.</p>,
        },
      ]}
    />
  );
}
