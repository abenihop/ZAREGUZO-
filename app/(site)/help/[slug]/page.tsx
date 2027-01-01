import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, LifeBuoy, Mail } from "lucide-react";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { serverEnv } from "@/lib/env";
import { SITE } from "@/lib/site";
import { withShare } from "@/lib/share-meta";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbLd, faqLd } from "@/lib/seo";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { ShareButtons } from "@/components/share/ShareButtons";
import { IconBox } from "@/components/ui/IconBox";
import { HELP_ARTICLES, HELP_CATEGORIES, fillHelp, getHelpArticle, helpText } from "@/lib/help/articles";
import { ArticleBody, HELP_ICONS } from "@/components/help/ArticleBody";
import { ArticleLink } from "@/components/help/HelpSearch";

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const a = getHelpArticle(slug);
  if (!a) return { title: "Article not found" };
  const copy = a[await getLocale()];
  const fee = serverEnv.platformFeePercent();
  return withShare(`/help/${a.slug}`, { title: fillHelp(copy.title, fee), description: fillHelp(copy.summary, fee) });
}

export default async function HelpArticlePage({ params }: PageProps<"/help/[slug]">) {
  const { slug } = await params;
  const a = getHelpArticle(slug);
  if (!a) notFound();
  const { t, locale } = await getTranslations();
  const fee = serverEnv.platformFeePercent();
  const copy = a[locale];
  const title = fillHelp(copy.title, fee);
  const category = HELP_CATEGORIES.find((c) => c.id === a.category)!;
  const related = HELP_ARTICLES.filter((x) => x.category === a.category && x.slug !== a.slug)
    .concat(HELP_ARTICLES.filter((x) => x.popular && x.category !== a.category && x.slug !== a.slug))
    .slice(0, 4)
    .map((x) => ({ slug: x.slug, title: fillHelp(x[locale].title, fee), summary: fillHelp(x[locale].summary, fee) }));
  const mailto = `mailto:${SITE.email}?subject=${encodeURIComponent(`${t("pages.help.emailSubject")}: ${title}`)}`;

  return (
    <article>
      <JsonLd
        data={[
          breadcrumbLd([{ name: "Home", path: "/" }, { name: "Help", path: "/help" }, { name: title, path: `/help/${a.slug}` }]),
          faqLd([{ q: title, a: `${fillHelp(copy.summary, fee)} ${fillHelp(helpText(copy), fee)}`.slice(0, 1500) }]),
        ]}
      />
      <header className="border-b border-line bg-tint-blue">
        <div className="container-page max-w-3xl py-12 lg:py-16">
          <Breadcrumbs label={t("crumbs.label")} items={[{ label: t("crumbs.home"), href: "/" }, { label: t("crumbs.help"), href: "/help" }, { label: title }]} />
          <Link href={`/help#topic-${a.category}`} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 hover:underline">
            <IconBox icon={HELP_ICONS[a.category]} className="!h-8 !w-8" />
            {category[locale]}
          </Link>
          <h1 className="h1-page mt-2">{title}</h1>
          <p className="mt-4 text-lg text-ink-muted">{fillHelp(copy.summary, fee)}</p>
        </div>
      </header>

      <div className="container-page max-w-3xl py-10 lg:py-12">
        <ArticleBody blocks={copy.body} fee={fee} />

        {copy.links?.length ? (
          <div className="mt-8">
            <h2 className="text-sm font-bold uppercase tracking-wide text-ink-muted">{t("helpCentre.seeAlso")}</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {copy.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-semibold text-brand-700 hover:border-brand-500/40 hover:bg-tint-blue">
                    {l.label} <ArrowRight aria-hidden className="h-4 w-4" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <ShareButtons className="mt-8" url={`/help/${a.slug}`} text={title} networks={["whatsapp", "telegram", "facebook"]} />

        <div className="card mt-10 p-4 sm:p-6" data-testid="help-still">
          <h2 className="h3-card">{t("helpCentre.stillTitle")}</h2>
          <p className="mt-1 text-ink-muted">{t("helpCentre.stillBody")}</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Link href="/dashboard/support" className="btn-primary">
              <LifeBuoy aria-hidden className="h-4 w-4" /> {t("helpCentre.contactCta")}
            </Link>
            <a href={mailto} className="btn-secondary">
              <Mail aria-hidden className="h-4 w-4" /> {SITE.email}
            </a>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="border-t border-line bg-surface">
          <div className="container-page max-w-3xl py-12 lg:py-16">
            <h2 className="h2-section">{t("helpCentre.related")}</h2>
            <ul className="mt-6 grid gap-4">
              {related.map((r) => (
                <li key={r.slug}>
                  <ArticleLink item={r} />
                </li>
              ))}
            </ul>
            <Link href="/help" className="mt-6 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-700 hover:underline">
              {t("helpCentre.allArticles")} <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}
    </article>
  );
}
