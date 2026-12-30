import { withShare } from "@/lib/share-meta";
import Link from "next/link";
import type { Metadata } from "next";
import { Clock, Languages, Mail, Phone, LifeBuoy } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";
import { SITE } from "@/lib/site";
import { Faq, PageHero, Section } from "@/components/content/Page";
import { JsonLd } from "@/components/seo/JsonLd";
import { faqLd } from "@/lib/seo";

export const metadata: Metadata = withShare("/help", {
  title: "Help & Contact",
  description: "Answers to common questions about sending, travelling, payments and ID checks, and how to contact Zareguzo support.",
});

export default async function HelpPage() {
  const { t } = await getTranslations();
  const mailto = `mailto:${SITE.email}?subject=${encodeURIComponent(t("pages.help.emailSubject"))}`;
  return (
    <>
      <PageHero pill={t("pages.help.pill")} title={t("pages.help.title")} intro={t("pages.help.intro")} />
      <div className="container-page pt-12 lg:pt-16">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <li className="card p-5">
            <Mail aria-hidden className="h-6 w-6 text-brand-600" />
            <h2 className="mt-2 font-bold">{t("pages.help.emailTitle")}</h2>
            <a href={mailto} className="inline-flex min-h-11 items-center break-all font-semibold text-brand-600">{SITE.email}</a>
            <p className="text-sm text-ink-muted">{t("pages.help.responseTime")}</p>
          </li>
          <li className="card p-5">
            <Phone aria-hidden className="h-6 w-6 text-brand-600" />
            <h2 className="mt-2 font-bold">{t("match.contact.phone")}</h2>
            {SITE.phone ? (
              <a href={`tel:${SITE.phone}`} className="inline-flex min-h-11 items-center font-semibold text-brand-600">{SITE.phoneDisplay}</a>
            ) : (
              <p className="mt-1 text-ink-muted">{t("footer.phoneSoon")}</p>
            )}
          </li>
          <li className="card p-5">
            <Clock aria-hidden className="h-6 w-6 text-brand-600" />
            <h2 className="mt-2 font-bold">{t("pages.help.hoursTitle")}</h2>
            <p className="mt-1 text-ink-muted">{t("support.hours")}</p>
          </li>
          <li className="card p-5">
            <Languages aria-hidden className="h-6 w-6 text-brand-600" />
            <h2 className="mt-2 font-bold">{t("pages.help.langTitle")}</h2>
            <p className="mt-1 text-ink-muted">{t("pages.help.langBody")}</p>
          </li>
        </ul>
      </div>
      <Section id="faq" title={t("pages.help.faqTitle")}>
        <Faq items={t.items<{ q: string; a: string }>("pages.help.faq")} />
        <JsonLd data={faqLd(t.items<{ q: string; a: string }>("pages.help.faq"))} />
      </Section>
      <Section title={t("support.title")} intro={t("support.body")} className="bg-surface">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="card bg-white p-5">
            <h3 className="font-extrabold">{t("support.helpLink")}</h3>
            <p className="mt-1 text-ink-muted">{t("support.helpLinkBody")}</p>
            <Link href="/dashboard/support" className="btn-primary mt-4 w-full sm:w-auto">
              <LifeBuoy aria-hidden className="h-4 w-4" /> {t("support.newTitle")}
            </Link>
          </div>
          <div className="card bg-white p-5">
            <h3 className="font-extrabold">{t("support.email")}</h3>
            <a href={mailto} className="btn-secondary mt-4 w-full sm:w-auto">
              <Mail aria-hidden className="h-4 w-4" /> {t("support.contact")}
            </a>
          </div>
        </div>
      </Section>
    </>
  );
}
