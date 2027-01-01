import { localizedMetadata } from "@/lib/i18n/metadata";
import { IconBox } from "@/components/ui/IconBox";
import { withShare } from "@/lib/share-meta";
import Link from "next/link";
import { Clock, Languages, Mail, Phone, LifeBuoy } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";
import { SITE } from "@/lib/site";
import { PageHero, Section } from "@/components/content/Page";
import { JsonLd } from "@/components/seo/JsonLd";
import { faqLd } from "@/lib/seo";
import { serverEnv } from "@/lib/env";
import { HELP_ARTICLES, HELP_CATEGORIES, fillHelp, helpIndex } from "@/lib/help/articles";
import { ArticleLink, HelpSearchBox, HelpSearchProvider, HelpSearchResults } from "@/components/help/HelpSearch";
import { HELP_ICONS } from "@/components/help/ArticleBody";

export const generateMetadata = localizedMetadata(withShare("/help", {
  title: "Help centre",
  description: "Search answers about sending, travelling, escrow payments, ID checks, cancellations and late parcels, or contact Zareguzo support.",
}), "meta.titles.help");

export default async function HelpPage({ searchParams }: PageProps<"/help">) {
  const sp = await searchParams;
  const initialQuery = (typeof sp.q === "string" ? sp.q : "").slice(0, 80);
  const { t, locale } = await getTranslations();
  const fee = serverEnv.platformFeePercent();
  const index = helpIndex(locale, fee);
  const popular = HELP_ARTICLES.filter((a) => a.popular).map((a) => ({ slug: a.slug, title: fillHelp(a[locale].title, fee), summary: fillHelp(a[locale].summary, fee) }));
  const mailto = `mailto:${SITE.email}?subject=${encodeURIComponent(t("pages.help.emailSubject"))}`;

  return (
    <HelpSearchProvider index={index} initialQuery={initialQuery}>
      <JsonLd data={faqLd(popular.map((p) => ({ q: p.title, a: p.summary })))} />
      <PageHero pill={t("helpCentre.pill")} title={t("helpCentre.title")} intro={t("helpCentre.intro")}>
        <HelpSearchBox />
      </PageHero>

      <HelpSearchResults>
        <Section title={t("helpCentre.popular")}>
          <ul className="grid gap-4 lg:grid-cols-2 lg:gap-6" data-testid="help-popular">
            {popular.map((a) => (
              <li key={a.slug}>
                <ArticleLink item={a} />
              </li>
            ))}
          </ul>
        </Section>

        <Section id="topics" title={t("helpCentre.browse")} className="bg-surface">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6" data-testid="help-topics">
            {HELP_CATEGORIES.map((c) => {
              const list = HELP_ARTICLES.filter((a) => a.category === c.id);
              return (
                <div key={c.id} id={`topic-${c.id}`} className="card scroll-mt-24 bg-white p-4 sm:p-6">
                  <div className="flex items-center gap-3">
                    <IconBox icon={HELP_ICONS[c.id]} />
                    <h3 className="h3-card min-w-0">{c[locale]}</h3>
                  </div>
                  <ul className="mt-3 divide-y divide-line">
                    {list.map((a) => (
                      <li key={a.slug}>
                        <Link href={`/help/${a.slug}`} className="flex min-h-11 items-center py-2 font-medium text-ink hover:text-brand-600 hover:underline">
                          {fillHelp(a[locale].title, fee)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Section>
      </HelpSearchResults>

      <Section id="contact" title={t("helpCentre.contactTitle")}>
        <ul className="grid gap-4 lg:gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <li className="card p-4 sm:p-6">
            <IconBox icon={Mail} />
            <h3 className="h3-card mt-4">{t("pages.help.emailTitle")}</h3>
            <a href={mailto} className="inline-flex min-h-11 items-center break-all font-semibold text-brand-600">{SITE.email}</a>
            <p className="text-sm text-ink-muted">{t("pages.help.responseTime")}</p>
          </li>
          <li className="card p-4 sm:p-6">
            <IconBox icon={Phone} />
            <h3 className="h3-card mt-4">{t("match.contact.phone")}</h3>
            {SITE.phone ? (
              <a href={`tel:${SITE.phone}`} className="btn-ghost">{SITE.phoneDisplay}</a>
            ) : (
              <p className="mt-1 text-ink-muted">{t("footer.phoneSoon")}</p>
            )}
          </li>
          <li className="card p-4 sm:p-6">
            <IconBox icon={Clock} />
            <h3 className="h3-card mt-4">{t("pages.help.hoursTitle")}</h3>
            <p className="mt-1 text-ink-muted">{t("support.hours")}</p>
          </li>
          <li className="card p-4 sm:p-6">
            <IconBox icon={Languages} />
            <h3 className="h3-card mt-4">{t("pages.help.langTitle")}</h3>
            <p className="mt-1 text-ink-muted">{t("pages.help.langBody")}</p>
          </li>
        </ul>
        <div className="mt-6 grid gap-4 lg:gap-6 sm:grid-cols-2">
          <div className="card p-4 sm:p-6">
            <h3 className="font-extrabold">{t("support.helpLink")}</h3>
            <p className="mt-1 text-ink-muted">{t("support.helpLinkBody")}</p>
            <Link href="/dashboard/support" className="btn-primary mt-4 w-full sm:w-auto">
              <LifeBuoy aria-hidden className="h-4 w-4" /> {t("support.newTitle")}
            </Link>
          </div>
          <div className="card p-4 sm:p-6">
            <h3 className="font-extrabold">{t("support.email")}</h3>
            <p className="mt-1 text-ink-muted">{t("support.body")}</p>
            <a href={mailto} className="btn-secondary mt-4 w-full sm:w-auto">
              <Mail aria-hidden className="h-4 w-4" /> {t("support.contact")}
            </a>
          </div>
        </div>
      </Section>
    </HelpSearchProvider>
  );
}
