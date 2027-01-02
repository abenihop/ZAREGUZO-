import { localizedMetadata } from "@/lib/i18n/metadata";
import { IconBox } from "@/components/ui/IconBox";
import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { EmailSettingsForm } from "@/components/emails/EmailSettingsForm";
import { TextSettingsForm } from "@/components/emails/TextSettingsForm";
import { textRemindersLive } from "@/lib/text/send";
import { PageTrail } from "@/components/nav/PageTrail";
import { PushSettings } from "@/components/push/PushSettings";

export const generateMetadata = localizedMetadata({ title: "Email settings", robots: { index: false } }, "meta.titles.emails");

export default async function EmailSettingsPage() {
  const user = await requireUser("/dashboard/emails");
  const { t } = await getTranslations();
  const p = user.profile;
  return (
    <div className="container-page max-w-3xl py-12 lg:py-16">
      <PageTrail back={"/dashboard"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("emailSettings.title") }]} />
      <h1 className="h1-page mt-2 flex items-center gap-3">
        <IconBox icon={Mail} size="lg" /> {t("emailSettings.title")}
      </h1>
      <p className="mt-2 text-lg text-ink-muted">{t("emailSettings.subtitle", { email: p.email })}</p>

      <div className="mt-8">
        <PushSettings compact />
      </div>

      <section className="mt-8">
        <h2 className="h3-card">{t("emailSettings.optionalTitle")}</h2>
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
        <h2 className="h3-card">{t("textSettings.title")}</h2>
        <p className="mt-1 text-ink-muted">{t("textSettings.body")}</p>
        <div className="card p-4 sm:p-6 mt-3 bg-white">
          <TextSettingsForm initial={{ channel: p.text_reminders ?? "off", phone: p.phone ?? "" }} live={textRemindersLive()} />
        </div>
      </section>

      <section className="card p-4 sm:p-6 mt-8 bg-surface">
        <h2 className="h3-card">{t("emailSettings.alwaysTitle")}</h2>
        <p className="mt-2 text-ink-muted">{t("emailSettings.alwaysBody")}</p>
      </section>
    </div>
  );
}
