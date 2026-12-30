import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import type { Metadata } from "next";
import { LegalPage } from "@/components/content/Page";
import { getTranslations } from "@/lib/i18n/server";
import { equalityAm } from "@/components/content/am/short-legal";
import { legalUpdatedAm } from "@/lib/site";
import { SITE } from "@/lib/site";

export const generateMetadata = localizedMetadata(withShare("/equality-diversity", {
  title: "Equality & Diversity",
  description: "Zareguzo’s commitment to treating every member fairly.",
}), "meta.titles.equality");

const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;

export default async function EqualityPage() {
  const { locale } = await getTranslations();
  if (locale === "am") return <LegalPage updated={legalUpdatedAm()} {...equalityAm()} />;
  return (
    <LegalPage
      title="Equality & Diversity Policy"
      updated={SITE.legalUpdated}
      intro={<p>Zareguzo is built for a diverse, international community. Everyone should be able to send and travel with us without discrimination.</p>}
      sections={[
        {
          id: "commitment",
          title: "Our commitment",
          body: (
            <p>
              We treat members, hub partners and staff fairly regardless of age, disability, gender reassignment, marriage or civil partnership, pregnancy or
              maternity, race (including colour, nationality and ethnic or national origin), religion or belief, sex or sexual orientation, the protected
              characteristics under the UK Equality Act 2010. We apply the same principle in every country we operate in.
            </p>
          ),
        },
        {
          id: "members",
          title: "What we expect from members",
          body: (
            <ul>
              <li>Do not refuse, cancel or treat a booking differently because of someone’s protected characteristics.</li>
              <li>Reasons to refuse an item must be about safety, the law or practical limits such as weight, never about who someone is.</li>
              <li>Harassment or abuse in chat or at a handover leads to suspension.</li>
            </ul>
          ),
        },
        {
          id: "access",
          title: "Accessibility and language",
          body: (
            <p>
              The site works in English and Amharic and is designed to be usable on any phone, with large buttons and readable text. If something is hard to use,
              tell us at {mail} and we will help you complete your booking another way.
            </p>
          ),
        },
        {
          id: "report",
          title: "Reporting discrimination",
          body: <p>Report any concern to {mail}. We investigate every report, keep it confidential, and never penalise someone for raising a concern in good faith.</p>,
        },
      ]}
    />
  );
}
