import { withShare } from "@/lib/share-meta";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ShareButtons } from "@/components/share/ShareButtons";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/blog/Markdown";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { formatPostDate, getPublishedPost, readingMinutes } from "@/lib/blog/data";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbLd, siteUrl } from "@/lib/seo";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug, await getLocale());
  if (!post) return { title: "Article not found" };
  // The picture comes from ./opengraph-image.tsx (the cover photo, or the airplane photo).
  const m = withShare(`/blog/${post.slug}`, { title: post.title, description: post.excerpt }, { image: null, type: "article" });
  return { ...m, openGraph: { ...m.openGraph, type: "article", publishedTime: post.publishedAt, modifiedTime: post.updatedAt || undefined } };
}

export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const { t, locale } = await getTranslations();
  const post = await getPublishedPost(slug, locale);
  if (!post) notFound();

  const url = `${siteUrl()}/blog/${post.slug}`;
  const articleLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title.slice(0, 110),
    description: post.excerpt,
    url,
    mainEntityOfPage: url,
    inLanguage: locale === "am" && !post.englishOnly ? "am" : "en",
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    image: [post.coverUrl ?? `${url}/opengraph-image`],
    author: { "@type": "Organization", name: "Zareguzo", url: siteUrl() },
    publisher: { "@id": `${siteUrl()}/#organization` },
  };

  return (
    <article>
      <JsonLd data={[articleLd, breadcrumbLd([{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name: post.title, path: `/blog/${post.slug}` }])]} />
      <header className="border-b border-line bg-tint-cyan">
        <div className="container-page max-w-3xl py-12 lg:py-16">
          <Breadcrumbs label={t("crumbs.label")} items={[{ label: t("crumbs.home"), href: "/" }, { label: t("crumbs.blog"), href: "/blog" }, { label: post.title }]} />
          <h1 className="h1-page mt-2">{post.title}</h1>
          <p className="mt-3 text-ink-muted">
            <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt, locale)}</time> · {t("blogPage.minRead", { n: readingMinutes(post.body) })}
          </p>
          <ShareButtons className="mt-5" url={`/blog/${post.slug}`} text={post.title} networks={["whatsapp", "telegram", "facebook"]} />
        </div>
      </header>
      <div className="container-page max-w-3xl py-10">
        {post.englishOnly && (
          <p className="mb-6 rounded-card border border-info/20 bg-info-bg px-4 py-3 text-sm font-medium text-info">{t("blogPage.englishOnly")}</p>
        )}
        {post.coverUrl && (
          <div className="relative mb-8 aspect-[16/9] overflow-hidden rounded-card border border-line bg-surface">
            <Image src={post.coverUrl} alt={post.coverAlt} fill sizes="(min-width: 768px) 720px, 100vw" className="object-cover" priority />
          </div>
        )}
        <p className="text-xl font-medium text-ink-muted">{post.excerpt}</p>
        <Markdown>{post.body}</Markdown>
        <ShareButtons className="mt-10 border-t border-line pt-6" url={`/blog/${post.slug}`} text={post.title} networks={["whatsapp", "telegram", "facebook"]} label={t("share.label")} />

        <aside className="card p-4 sm:p-6 mt-12">
          <h2 className="h3-card">{t("blogPage.ctaTitle")}</h2>
          <p className="mt-2 text-ink-muted">{t("blogPage.ctaBody")}</p>
          <Link href="/signup" className="btn-primary mt-4 w-full sm:w-auto">
            {t("blogPage.ctaButton")}
          </Link>
        </aside>
      </div>
    </article>
  );
}
