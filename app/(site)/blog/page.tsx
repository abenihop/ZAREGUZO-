import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import { EmptyState } from "@/components/ui/EmptyState";
import { Newspaper, Package, Plane, ShieldCheck } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CardGrid, PageHero, Section } from "@/components/content/Page";
import { getTranslations } from "@/lib/i18n/server";
import { formatPostDate, listPublishedPosts } from "@/lib/blog/data";

export const generateMetadata = localizedMetadata(withShare("/blog", {
  title: "Blog",
  description: "Guides and stories about sending parcels to Ethiopia and travelling with Zareguzo.",
}), "meta.titles.blog");

/** Shown only until the first article is published. */
const COMING = [
  { icon: Package, title: "What can I send to Ethiopia?", body: "A plain-English guide to customs rules and what travellers can carry." },
  { icon: Plane, title: "Earning from your spare kilos", body: "How travellers set a fair price and stay safe on every trip." },
  { icon: ShieldCheck, title: "How escrow protects you", body: "Where your money is between booking and collection, step by step." },
];

export default async function BlogPage() {
  const { t, locale } = await getTranslations();
  const posts = await listPublishedPosts(locale);

  return (
    <>
      <PageHero pill={t("blogPage.pill")} title={t("blogPage.title")} intro={t("blogPage.intro")} tint="bg-tint-cyan" />
      {posts.length === 0 ? (
        <>
        <div className="container-page pt-12 lg:pt-16">
          <EmptyState icon={Newspaper} title={t("empty.blog.title")} body={t("empty.blog.subtitle")} />
        </div>
        <Section title={t("blogPage.comingTitle")} intro={t("blogPage.comingIntro")}>
          <CardGrid items={COMING} />
        </Section>
        </>
      ) : (
        <Section title={t("blogPage.latest")}>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-reveal-stagger>
            {posts.map((p, i) => (
              <li key={p.slug} className="card lift flex flex-col overflow-hidden">
                <Link href={`/blog/${p.slug}`} className="flex flex-1 flex-col">
                  {p.coverUrl ? (
                    <div className="relative aspect-[16/9] bg-surface">
                      <Image
                        src={p.coverUrl}
                        alt={p.coverAlt}
                        fill
                        sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                        className="object-cover"
                        priority={i === 0}
                      />
                    </div>
                  ) : (
                    <div aria-hidden className="flex aspect-[16/9] items-center justify-center bg-tint-blue"><IconBox icon={Newspaper} size="xl" tone="white" /></div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-sm text-ink-muted">{formatPostDate(p.publishedAt, locale)}</p>
                    <h2 className="h3-card mt-1">{p.title}</h2>
                    <p className="mt-2 flex-1 text-ink-muted">{p.excerpt}</p>
                    <span className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand-600">{t("blogPage.readMore")}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
