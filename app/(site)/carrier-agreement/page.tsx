import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/content/Page";
import { getTranslations } from "@/lib/i18n/server";
import { carrierAm } from "@/components/content/am/short-legal";
import { legalUpdatedAm } from "@/lib/site";
import { SITE } from "@/lib/site";

export const generateMetadata = localizedMetadata(withShare("/carrier-agreement", {
  title: "Carrier Agreement",
  description: "The additional terms for travellers who carry items with Zareguzo.",
}), "meta.titles.carrier");

export default async function CarrierAgreementPage() {
  const { locale } = await getTranslations();
  if (locale === "am") return <LegalPage updated={legalUpdatedAm()} {...carrierAm()} />;
  return (
    <LegalPage
      title="Carrier Agreement"
      updated={SITE.legalUpdated}
      intro={
        <p>
          This agreement applies to travellers in addition to our <Link href="/terms">Terms of Service</Link>. By posting a trip or accepting a parcel, you agree to it.
        </p>
      }
      sections={[
        {
          id: "eligibility",
          title: "Before you travel",
          body: (
            <ul>
              <li>Your ID must be verified by Zareguzo before senders can book you.</li>
              <li>For every trip you confirm, separately, that you hold a valid visa or right of entry, and that your passport or travel document is valid for the route.</li>
              <li>Only offer space you genuinely have within your airline’s baggage allowance.</li>
            </ul>
          ),
        },
        {
          id: "inspection",
          title: "Inspecting and refusing items",
          body: (
            <ul>
              <li>You must be able to see what you are carrying. Inspect every item at drop-off and refuse anything sealed, undeclared or on the <Link href="/trust-safety#prohibited-items">prohibited items list</Link>.</li>
              <li>You may refuse any item for safety reasons without penalty. Tell the sender in the booking chat and cancel or contact us.</li>
              <li>Never accept items or payment outside Zareguzo for a booking made on Zareguzo.</li>
            </ul>
          ),
        },
        {
          id: "customs",
          title: "Airports and customs",
          body: (
            <p>
              You are legally responsible for the contents of your luggage. Answer airline, security and customs questions truthfully, declare items where required, and
              follow the instructions of officials. If an item is seized or refused, tell the sender and Zareguzo straight away.
            </p>
          ),
        },
        {
          id: "care",
          title: "Looking after the item",
          body: (
            <ul>
              <li>Keep the item safe and dry, and deliver it on the agreed trip.</li>
              <li>Confirm the drop-off only with the sender’s drop-off code, and the collection only with the recipient’s collection code.</li>
              <li>If your plans change, tell the sender and Zareguzo as soon as possible.</li>
            </ul>
          ),
        },
        {
          id: "payment",
          title: "Getting paid",
          body: (
            <p>
              Your earnings are the agreed price less Zareguzo’s service fee shown on the <Link href="/pricing">Pricing</Link> page. They are released 24 hours after the
              collection handover, unless a dispute is open. If a dispute is decided against you, the payment may be refunded to the sender in full or in part.
            </p>
          ),
        },
        {
          id: "status",
          title: "Your status and taxes",
          body: (
            <p>
              You carry items as an independent individual, not as an employee or agent of Zareguzo. You are responsible for any tax due on your earnings in the
              countries where you live and work.
            </p>
          ),
        },
        {
          id: "breach",
          title: "If these rules are broken",
          body: (
            <p>
              We may withhold payment for a booking under dispute, and suspend or close the account of a traveller who breaks this agreement. Where the law requires
              it, we will report suspected illegal activity to the authorities.
            </p>
          ),
        },
      ]}
    />
  );
}
