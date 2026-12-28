import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { EmailSettingsForm } from "@/components/emails/EmailSettingsForm";
import { TextSettingsForm } from "@/components/emails/TextSettingsForm";
import { textRemindersLive } from "@/lib/text/send";

export const metadata: Metadata = { title: "Email settings", robots: { index: false } };

export default async function EmailSettingsPage() {
  const user = await requireUser("/dashboard/emails");
  const { t } = await getTranslations();
  const p = user.profile;
  return (
    <div className="container-page max-w-3xl py-10 lg:py-12">
      <Link href="/dashboard" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">← {t("alerts.back")}</Link>
      <h1 className="mt-2 flex items-center gap-2 text-3xl font-extrabold sm:text-4xl">
        <Mail aria-hidden className="h-8 w-8 text-brand-600" /> {t("emailSettings.title")}
      </h1>
      <p className="mt-2 text-lg text-ink-muted">{t("emailSettings.subtitle", { email: p.email })}</p>

      <section className="mt-8">
        <h2 className="text-lg font-extrabold">{t("emailSettings.optionalTitle")}</h2>
        <div className="mt-3">
          <EmailSettingsForm
            initial={{
              email_route_alerts: p.email_route_alerts ?? true,
              email_chat_reminders: p.email_chat_reminders ?? true,
              email_news: p.email_news ?? false,
              email_admin_summary: p.email_admin_summary ?? true,
            }}
            isAdmin={p.role === "admin"}
          />
        </div>
      </section>

      <section id="texts" className="mt-10 scroll-mt-24">
        <h2 className="text-lg font-extrabold">{t("textSettings.title")}</h2>
        <p className="mt-1 text-ink-muted">{t("textSettings.body")}</p>
        <div className="card mt-3 bg-white p-4 sm:p-5">
          <TextSettingsForm initial={{ channel: p.text_reminders ?? "off", phone: p.phone ?? "" }} live={textRemindersLive()} />
        </div>
      </section>

      <section className="card mt-8 bg-surface p-5">
        <h2 className="text-lg font-extrabold">{t("emailSettings.alwaysTitle")}</h2>
        <p className="mt-2 text-ink-muted">{t("emailSettings.alwaysBody")}</p>
      </section>
    </div>
  );
}
