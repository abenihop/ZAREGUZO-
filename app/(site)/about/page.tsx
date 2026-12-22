import type { Metadata } from "next";
import { CardGrid, CtaBand, EnglishOnlyNotice, PageHero, Section } from "@/components/content/Page";

export const metadata: Metadata = {
  title: "About Us",
  description: "Zareguzo — “today’s journey” in Amharic — connects the Ethiopian diaspora with travellers already flying home.",
};

const VALUES = [
  { emoji: "🤝", title: "Community first", body: "Every delivery is one person helping another. We keep the community safe with ID checks, reviews and clear rules." },
  { emoji: "🛡️", title: "Money protected", body: "Payments sit in escrow until the parcel is collected, so nobody has to rely on trust alone." },
  { emoji: "🌍", title: "Built for the diaspora", body: "Designed for families sending between the UK, US, Dubai and Ethiopia, in English and Amharic." },
  { emoji: "⚖️", title: "Fair to travellers", body: "Travellers set their own price and keep most of it. Our fee pays for escrow, ID checks and support." },
];

export default function AboutPage() {
  return (
    <>
      <EnglishOnlyNotice />
      <PageHero pill="🌍 ABOUT ZAREGUZO" title="Send it with today’s journey." intro="“Zare” means today and “Guzo” means journey in Amharic. Someone is flying home today, and your parcel can go with them." />
      <Section title="Why we started">
        <div className="max-w-3xl space-y-4 text-lg text-ink-muted">
          <p>
            Sending a parcel home to Ethiopia can cost hundreds of pounds and take a week or more with a courier. Meanwhile, thousands of people fly from London, Washington DC and Dubai to Addis Ababa every week with spare space in their luggage.
          </p>
          <p>
            Families have always asked friends and relatives to carry things home. Zareguzo makes that safe and fair for strangers: everyone is ID-checked, payment is held in escrow, and every handover is confirmed with a one-time code.
          </p>
        </div>
      </Section>
      <Section title="What we believe" className="bg-surface">
        <CardGrid items={VALUES} />
      </Section>
      <Section title="The company">
        <div className="max-w-3xl space-y-2 text-ink-muted">
          <p>Zareguzo Ltd is registered in England &amp; Wales.</p>
          <p>
            Contact: <a href="mailto:info@zareguzo.site" className="font-semibold text-brand-600">info@zareguzo.site</a>
          </p>
        </div>
      </Section>
      <CtaBand title="Someone is flying your route today" body="Post your item or your trip in 30 seconds." href="/post/item" label="📦 Send an Item →" secondary={{ href: "/post/trip", label: "✈️ Earn While Travelling" }} />
    </>
  );
}
