import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import type { Metadata } from "next";
import { Cog, FileText, Mail, MessageSquare, Plane, ShieldCheck, ShoppingBag, Stethoscope, TrainFront, UserCheck } from "lucide-react";
import { SITE } from "@/lib/site";
import { getTranslations } from "@/lib/i18n/server";
import { CardGrid, Faq, PageHero, Section } from "@/components/content/Page";
import { EnquiryForm } from "@/components/business/EnquiryForm";

export const generateMetadata = localizedMetadata(withShare("/business", {
  title: "For Business",
  description: "Same-day hand-carry of documents, parts and goods to Ethiopia with ID-verified travellers.",
}), "meta.titles.business");

const COPY = {
  en: {
    pill: "FOR BUSINESS",
    title: "Same-day delivery for teams that can’t wait",
    intro: "Documents, parts and stock carried by ID-verified travellers already flying your route, with escrow and proof of every handover.",
    talk: "Talk to our business team",
    usesTitle: "What businesses send",
    uses: [
      { icon: FileText, title: "Legal documents", body: "Signed contracts, certificates and originals delivered by hand, often the same day." },
      { icon: Stethoscope, title: "Medical & pharmaceutical", body: "Lawful medical supplies with the right paperwork, carried by checked travellers." },
      { icon: Cog, title: "Business-critical parts", body: "Spare parts and equipment that can’t wait a week for a courier." },
      { icon: ShoppingBag, title: "Retail & e-commerce", body: "Regular stock runs for shops and online sellers serving Ethiopia." },
      { icon: Plane, title: "Airport hand-carry", body: "Premium hand-carry for urgent items, with handover at the airport." },
      { icon: TrainFront, title: "UK rail feeders", body: "Same-day rail from Manchester, Birmingham and Glasgow to Heathrow." },
    ],
    stepsTitle: "How it works for business",
    steps: [
      { icon: MessageSquare, title: "Tell us what you send", body: "Volumes, routes, typical sizes and how quickly items must arrive." },
      { icon: UserCheck, title: "We set up your account", body: "One verified business account, with invoices and a named contact." },
      { icon: ShieldCheck, title: "Send with confidence", body: "Every delivery uses verified travellers, escrow and handover codes." },
    ],
    formIntro: `Tell us what you send and where. We reply within 1 working day. Prefer email? Write to ${SITE.email}.`,
    faqTitle: "Questions",
    faq: [
      { q: "Can we get invoices?", a: "Yes. Business accounts receive an invoice for every delivery." },
      { q: "Is there a minimum volume?", a: "No. We’ll suggest the best set-up for how often you send." },
      { q: "What can’t we send?", a: "The same prohibited items apply to everyone, including dangerous goods, cash and anything restricted by Ethiopian customs. See Trust & Safety for the full list." },
      { q: "Who sees our documents?", a: "Only the traveller who carries them, and only as much as they need to check the contents are safe." },
    ],
  },
  am: {
    pill: "ለንግድ",
    title: "መጠበቅ ለማይችሉ ቡድኖች በዚያው ቀን ማድረስ",
    intro: "ሰነዶች፣ መለዋወጫዎችና ሸቀጦች በእርስዎ መንገድ ቀድመው በሚበሩ ማንነታቸው በተረጋገጠ ተጓዦች ይጓጓዛሉ፤ ከእስክሮው ጥበቃና ከእያንዳንዱ ርክክብ ማረጋገጫ ጋር።",
    talk: "የንግድ ቡድናችንን ያነጋግሩ",
    usesTitle: "ንግዶች የሚልኩት",
    uses: [
      { icon: FileText, title: "የሕግ ሰነዶች", body: "የተፈረሙ ውሎች፣ የምስክር ወረቀቶችና ዋና ሰነዶች በእጅ ይደርሳሉ፤ ብዙውን ጊዜ በዚያው ቀን።" },
      { icon: Stethoscope, title: "የሕክምናና የመድኃኒት ዕቃዎች", body: "ተገቢ ሰነድ ያላቸው ሕጋዊ የሕክምና ዕቃዎች፣ ማንነታቸው በተረጋገጡ ተጓዦች።" },
      { icon: Cog, title: "ለንግድ ወሳኝ መለዋወጫዎች", body: "ለተላላኪ (ኩሪየር) አንድ ሳምንት መጠበቅ የማይችሉ መለዋወጫዎችና መሣሪያዎች።" },
      { icon: ShoppingBag, title: "ችርቻሮና ኦንላይን ንግድ", body: "ኢትዮጵያን ለሚያገለግሉ ሱቆችና ኦንላይን ሻጮች መደበኛ የሸቀጥ ጭነቶች።" },
      { icon: Plane, title: "በአየር ማረፊያ በእጅ ማድረስ", body: "ለአስቸኳይ ዕቃዎች ልዩ በእጅ የማድረስ አገልግሎት፣ በአየር ማረፊያ ርክክብ።" },
      { icon: TrainFront, title: "የዩናይትድ ኪንግደም የባቡር መጋቢ መስመሮች", body: "ከማንቸስተር፣ ከበርሚንግሃምና ከግላስጎ ወደ ሂትሮው በዚያው ቀን በባቡር።" },
    ],
    stepsTitle: "ለንግድ እንዴት እንደሚሰራ",
    steps: [
      { icon: MessageSquare, title: "የሚልኩትን ይንገሩን", body: "መጠኖች፣ መንገዶች፣ የተለመዱ መጠኖችና ዕቃዎች በምን ያህል ፍጥነት መድረስ እንዳለባቸው።" },
      { icon: UserCheck, title: "መለያዎን እናዘጋጃለን", body: "አንድ የተረጋገጠ የንግድ መለያ፣ ከደረሰኞችና ከተመደበ የእውቂያ ሰው ጋር።" },
      { icon: ShieldCheck, title: "በእርግጠኝነት ይላኩ", body: "እያንዳንዱ ርክክብ የተረጋገጡ ተጓዦችን፣ እስክሮውንና የርክክብ ኮዶችን ይጠቀማል።" },
    ],
    formIntro: `የሚልኩትንና ወዴት እንደሚልኩ ይንገሩን። በ1 የሥራ ቀን ውስጥ እንመልሳለን። በኢሜይል ይመርጣሉ? ወደ ${SITE.email} ይጻፉ።`,
    faqTitle: "ጥያቄዎች",
    faq: [
      { q: "ደረሰኝ ማግኘት እንችላለን?", a: "አዎ። የንግድ መለያዎች ለእያንዳንዱ ርክክብ ደረሰኝ ይቀበላሉ።" },
      { q: "ዝቅተኛ የመጠን ገደብ አለ?", a: "የለም። በሚልኩበት ድግግሞሽ መሠረት የተሻለውን አደረጃጀት እንጠቁማለን።" },
      { q: "ምን መላክ አንችልም?", a: "ተመሳሳይ የተከለከሉ ዕቃዎች ለሁሉም ተፈጻሚ ናቸው፤ አደገኛ ዕቃዎችን፣ ጥሬ ገንዘብንና በኢትዮጵያ ጉምሩክ የተገደበ ማንኛውንም ነገር ጨምሮ። ሙሉ ዝርዝሩን በእምነትና ደህንነት ገጽ ይመልከቱ።" },
      { q: "ሰነዶቻችንን ማን ያያል?", a: "የሚሸከማቸው ተጓዥ ብቻ፣ እሱም ይዘቱ ደህንነቱ የተጠበቀ መሆኑን ለማረጋገጥ የሚያስፈልገውን ያህል ብቻ።" },
    ],
  },
};

export default async function BusinessPage() {
  const { locale } = await getTranslations();
  const c = COPY[locale === "am" ? "am" : "en"];
  return (
    <>
      <PageHero pill={c.pill} title={c.title} intro={c.intro} tint="bg-tint-purple" photo="shopPacking">
        <a href="#enquiry" className="btn-primary mt-6 w-full sm:w-auto">
          <Mail aria-hidden className="h-4 w-4" /> {c.talk}
        </a>
      </PageHero>
      <Section title={c.usesTitle}>
        <CardGrid items={c.uses} />
      </Section>
      <Section title={c.stepsTitle} className="bg-surface">
        <CardGrid items={c.steps} />
      </Section>
      <Section id="enquiry" title={c.talk} intro={c.formIntro}>
        <div className="max-w-3xl">
          <EnquiryForm />
        </div>
      </Section>
      <Section title={c.faqTitle}>
        <Faq items={c.faq} />
      </Section>
    </>
  );
}
