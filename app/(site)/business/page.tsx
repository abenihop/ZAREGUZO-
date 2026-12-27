import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { SITE } from "@/lib/site";
import { CardGrid, EnglishOnlyNotice, Faq, PageHero, Section } from "@/components/content/Page";
import { EnquiryForm } from "@/components/business/EnquiryForm";

export const metadata: Metadata = {
  title: "For Business",
  description: "Same-day hand-carry of documents, parts and goods between the UK, US, Dubai and Ethiopia with ID-verified travellers.",
};

const USES = [
  { emoji: "📄", title: "Legal documents", body: "Signed contracts, certificates and originals delivered by hand, often the same day." },
  { emoji: "🧬", title: "Medical & pharmaceutical", body: "Lawful medical supplies with the right paperwork, carried by checked travellers." },
  { emoji: "⚙️", title: "Business-critical parts", body: "Spare parts and equipment that can’t wait a week for a courier." },
  { emoji: "🛍️", title: "Retail & e-commerce", body: "Regular stock runs for shops and online sellers serving Ethiopia." },
  { emoji: "🛫", title: "Airport hand-carry", body: "Premium hand-carry for urgent items, with handover at the airport." },
  { emoji: "🚆", title: "UK rail feeders", body: "Same-day rail from Manchester, Birmingham and Glasgow to Heathrow." },
];

const STEPS = [
  { emoji: "01", title: "Tell us what you send", body: "Volumes, routes, typical sizes and how quickly items must arrive." },
  { emoji: "02", title: "We set up your account", body: "One verified business account, with invoices and a named contact." },
  { emoji: "03", title: "Send with confidence", body: "Every delivery uses verified travellers, escrow and handover codes." },
];

export default function BusinessPage() {
  return (
    <>
      <EnglishOnlyNotice />
      <PageHero pill="🏢 FOR BUSINESS" title="Same-day delivery for teams that can’t wait" intro="Documents, parts and stock carried by ID-verified travellers already flying your route, with escrow and proof of every handover." tint="bg-tint-purple">
        <a href="#enquiry" className="btn-primary mt-6 w-full sm:w-auto">
          <Mail aria-hidden className="h-4 w-4" /> Talk to our business team
        </a>
      </PageHero>
      <Section title="What businesses send">
        <CardGrid items={USES} />
      </Section>
      <Section title="How it works for business" className="bg-surface">
        <CardGrid items={STEPS} />
      </Section>
      <Section id="enquiry" title="Talk to our business team" intro={`Tell us what you send and where. We reply within 1 working day. Prefer email? Write to ${SITE.email}.`}>
        <div className="max-w-3xl">
          <EnquiryForm />
        </div>
      </Section>
      <Section title="Questions">
        <Faq
          items={[
            { q: "Can we get invoices?", a: "Yes. Business accounts receive an invoice for every delivery." },
            { q: "Is there a minimum volume?", a: "No. We’ll suggest the best set-up for how often you send." },
            { q: "What can’t we send?", a: "The same prohibited items apply to everyone, including dangerous goods, cash and anything restricted by Ethiopian customs. See Trust & Safety for the full list." },
            { q: "Who sees our documents?", a: "Only the traveller who carries them, and only as much as they need to check the contents are safe." },
          ]}
        />
      </Section>
    </>
  );
}
