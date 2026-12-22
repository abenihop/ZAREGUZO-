import type { Metadata } from "next";
import { LegalPage } from "@/components/content/Page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "Zareguzo uses only the cookies needed to keep you logged in and remember your language.",
};

export default function CookiesPage() {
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
              consent. If we ever add analytics or other optional cookies, we will ask for your permission first and update this page.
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
