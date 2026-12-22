import type { Metadata } from "next";
import { CardGrid, EnglishOnlyNotice, PageHero, Section } from "@/components/content/Page";

export const metadata: Metadata = {
  title: "Blog",
  description: "Guides and stories about sending parcels to Ethiopia and travelling with Zareguzo.",
};

/** TODO(content): replace with real articles (or a CMS) before promoting the blog. */
const COMING = [
  { emoji: "📦", title: "What can I send to Ethiopia?", body: "A plain-English guide to customs rules and what travellers can carry." },
  { emoji: "✈️", title: "Earning from your spare kilos", body: "How travellers set a fair price and stay safe on every trip." },
  { emoji: "🛡️", title: "How escrow protects you", body: "Where your money is between booking and collection, step by step." },
];

export default function BlogPage() {
  return (
    <>
      <EnglishOnlyNotice />
      <PageHero pill="📝 BLOG" title="Stories and guides" intro="Our first articles are on the way. Here’s what we’re writing." tint="bg-tint-cyan" />
      <Section title="Coming soon">
        <CardGrid items={COMING} />
      </Section>
    </>
  );
}
