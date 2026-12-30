import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import { Globe2, HeartHandshake, Scale, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { CardGrid, CtaBand, PageHero, Section } from "@/components/content/Page";
import { getTranslations } from "@/lib/i18n/server";
import { SITE } from "@/lib/site";

export const generateMetadata = localizedMetadata(withShare("/about", {
  title: "About Us",
  description: "Zareguzo — “today’s journey” in Amharic — connects the Ethiopian diaspora with travellers already flying home.",
}), "meta.titles.about");

const COPY = {
  en: {
    pill: "ABOUT ZAREGUZO",
    title: "Send it with today’s journey.",
    intro: "“Zare” means today and “Guzo” means journey in Amharic. Someone is flying home today, and your parcel can go with them.",
    whyTitle: "Why we started",
    why: [
      "Sending a parcel home to Ethiopia can cost hundreds of pounds and take a week or more with a courier. Meanwhile, thousands of people fly to Addis Ababa every week from the UK, North America, Europe, the Gulf, Africa and Asia with spare space in their luggage.",
      "Families have always asked friends and relatives to carry things home. Zareguzo makes that safe and fair for strangers: everyone is ID-checked, payment is held in escrow, and every handover is confirmed with a one-time code.",
    ],
    valuesTitle: "What we believe",
    values: [
      { icon: HeartHandshake, title: "Community first", body: "Every delivery is one person helping another. We keep the community safe with ID checks, reviews and clear rules." },
      { icon: ShieldCheck, title: "Money protected", body: "Payments sit in escrow until the parcel is collected, so nobody has to rely on trust alone." },
      { icon: Globe2, title: "Built for the diaspora", body: "Designed for families sending to Ethiopia from around the world, in English and Amharic." },
      { icon: Scale, title: "Fair to travellers", body: "Travellers set their own price and keep most of it. Our fee pays for escrow, ID checks and support." },
    ],
    companyTitle: "The company",
    company: "Zareguzo Ltd is registered in England & Wales.",
    contact: "Contact:",
    ctaTitle: "Someone is flying your route today",
    ctaBody: "Post your item or your trip in 30 seconds.",
    ctaSend: "Send an Item →",
    ctaTravel: "Earn While Travelling",
  },
  am: {
    pill: "ስለ ZAREGUZO",
    title: "በዛሬው ጉዞ ይላኩት።",
    intro: "Zareguzo የሚለው ስም „ዛሬ“ እና „ጉዞ“ ከሚሉት የአማርኛ ቃላት የተገኘ ነው። ዛሬ አንድ ሰው ወደ ቤቱ እየበረረ ነው፤ ጥቅልዎም አብሮት ሊሄድ ይችላል።",
    whyTitle: "ለምን ጀመርን",
    why: [
      "ጥቅልን ወደ ኢትዮጵያ መላክ በተላላኪ (ኩሪየር) በመቶዎች የሚቆጠር ፓውንድ ሊያስወጣና ሳምንት ወይም ከዚያ በላይ ሊወስድ ይችላል። በሌላ በኩል በሺዎች የሚቆጠሩ ሰዎች በየሳምንቱ ከዩናይትድ ኪንግደም፣ ከሰሜን አሜሪካ፣ ከአውሮፓ፣ ከባሕረ ሰላጤው፣ ከአፍሪካና ከእስያ ወደ አዲስ አበባ በሻንጣቸው ትርፍ ቦታ ይዘው ይበርራሉ።",
      "ቤተሰቦች ሁልጊዜም ጓደኞቻቸውንና ዘመዶቻቸውን ዕቃ ወደ ቤት እንዲያደርሱላቸው ይጠይቃሉ። Zareguzo ይህንን ለማይተዋወቁ ሰዎችም ደህንነቱ የተጠበቀና ፍትሐዊ ያደርገዋል፤ ሁሉም ሰው ማንነቱ ይረጋገጣል፣ ክፍያው በእስክሮው ይያዛል፣ እያንዳንዱ ርክክብም በአንድ ጊዜ ብቻ በሚያገለግል ኮድ ይረጋገጣል።",
    ],
    valuesTitle: "የምናምንበት",
    values: [
      { icon: HeartHandshake, title: "ማኅበረሰብ ይቀድማል", body: "እያንዳንዱ ርክክብ አንድ ሰው ሌላውን የሚረዳበት ነው። ማኅበረሰቡን በማንነት ማረጋገጫ፣ በግምገማዎችና በግልጽ ደንቦች እንጠብቃለን።" },
      { icon: ShieldCheck, title: "ገንዘብ ይጠበቃል", body: "ጥቅሉ እስኪሰበሰብ ድረስ ክፍያዎች በእስክሮው ይቆያሉ፤ ስለዚህ ማንም በእምነት ላይ ብቻ መደገፍ የለበትም።" },
      { icon: Globe2, title: "ለዳያስፖራው የተገነባ", body: "ከዓለም ዙሪያ ወደ ኢትዮጵያ ለሚልኩ ቤተሰቦች በእንግሊዝኛና በአማርኛ የተዘጋጀ።" },
      { icon: Scale, title: "ለተጓዦች ፍትሐዊ", body: "ተጓዦች የራሳቸውን ዋጋ ይወስናሉ፤ አብዛኛውንም ያገኛሉ። ክፍያችን ለእስክሮው፣ ለማንነት ማረጋገጫና ለድጋፍ ይውላል።" },
    ],
    companyTitle: "ኩባንያው",
    company: "Zareguzo Ltd በእንግሊዝና ዌልስ የተመዘገበ ኩባንያ ነው።",
    contact: "ያግኙን፦",
    ctaTitle: "ዛሬ አንድ ሰው በእርስዎ መንገድ እየበረረ ነው",
    ctaBody: "ዕቃዎን ወይም ጉዞዎን በ30 ሰከንድ ይለጥፉ።",
    ctaSend: "ዕቃ ይላኩ →",
    ctaTravel: "እየተጓዙ ገቢ ያግኙ",
  },
};

export default async function AboutPage() {
  const { locale } = await getTranslations();
  const c = COPY[locale === "am" ? "am" : "en"];
  return (
    <>
      <PageHero pill={c.pill} title={c.title} intro={c.intro} photo="portraitWoman" />
      <Section title={c.whyTitle}>
        <div className="max-w-3xl space-y-4 text-lg text-ink-muted">
          {c.why.map((p) => (
            <p key={p.slice(0, 20)}>{p}</p>
          ))}
        </div>
      </Section>
      <Section title={c.valuesTitle} className="bg-surface">
        <CardGrid items={c.values} />
      </Section>
      <Section title={c.companyTitle}>
        <div className="max-w-3xl space-y-2 text-ink-muted">
          <p>{c.company}</p>
          <p>
            {c.contact}{" "}
            <a href={`mailto:${SITE.email}`} className="font-semibold text-brand-600">
              {SITE.email}
            </a>
          </p>
        </div>
      </Section>
      <CtaBand title={c.ctaTitle} body={c.ctaBody} href="/post/item" label={c.ctaSend} secondary={{ href: "/post/trip", label: c.ctaTravel }} />
    </>
  );
}
