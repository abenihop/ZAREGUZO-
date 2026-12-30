import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/content/Page";
import { SITE, companyLine, legalUpdatedAm } from "@/lib/site";
import { getTranslations } from "@/lib/i18n/server";
import { termsAm } from "@/components/content/am/terms";

export const generateMetadata = localizedMetadata(withShare("/terms", {
  title: "Terms of Service",
  description: "The terms for using Zareguzo as a sender or traveller.",
}), "meta.titles.terms");

const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;

function Contact() {
  return (
    <ul>
      <li>{companyLine()}</li>
      <li>
        Email: <a href={`mailto:${SITE.email}`} className="inline-flex min-h-11 items-center">{SITE.email}</a>
      </li>
      {SITE.phone && (
        <li>
          Phone: <a href={`tel:${SITE.phone}`} className="inline-flex min-h-11 items-center">{SITE.phoneDisplay}</a>
        </li>
      )}
    </ul>
  );
}

export default async function TermsPage() {
  const { locale } = await getTranslations();
  if (locale === "am") return <LegalPage updated={legalUpdatedAm()} {...termsAm()} />;
  return (
    <LegalPage
      title="Terms of Service"
      updated={SITE.legalUpdated}
      intro={
        <p>
          These terms are an agreement between you and {companyLine()} (“Zareguzo”, “we”). By creating an account you agree to them. Travellers also agree to
          the <Link href="/carrier-agreement">Carrier Agreement</Link>. Please also read our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      }
      sections={[
        {
          id: "service",
          title: "What Zareguzo does",
          body: (
            <p>
              Zareguzo is an online marketplace. We introduce people who want to send items (“senders”) to people travelling the same route with spare luggage
              space (“travellers”), hold the payment in escrow and provide tools for handovers, chat and disputes. Zareguzo is not a courier, freight forwarder or
              airline, and does not itself carry items. The agreement to carry an item is between the sender and the traveller.
            </p>
          ),
        },
        {
          id: "accounts",
          title: "Your account",
          body: (
            <ul>
              <li>You must be 18 or over and able to enter into a contract.</li>
              <li>Give accurate information and keep it up to date. One account per person.</li>
              <li>Everyone must pass an ID check before they can be matched. We may refuse or remove verification at our discretion.</li>
              <li>Keep your password and handover codes private. You are responsible for activity on your account.</li>
            </ul>
          ),
        },
        {
          id: "items",
          title: "What you may send",
          body: (
            <ul>
              <li>Senders must describe items accurately, state a fair declared value and confirm that the item contains nothing on our <Link href="/trust-safety#prohibited-items">prohibited items list</Link>.</li>
              <li>Senders are responsible for making sure items are legal to export from the departure country and import into the destination country, and for any customs duties.</li>
              <li>Travellers may inspect any item and may refuse it for any safety reason. Never ask a traveller to carry a sealed item they cannot inspect.</li>
            </ul>
          ),
        },
        {
          id: "bookings",
          title: "Bookings and prices",
          body: (
            <p>
              Travellers set their price per kg. When a sender books, the agreed weight and price are shown before they confirm, and the traveller’s available space
              is reserved. A booking can be cancelled by either person before payment. After payment, contact us at {mail} to cancel; whether you receive a full
              refund depends on the stage of the delivery.
            </p>
          ),
        },
        {
          id: "payments",
          title: "Payments, escrow and fees",
          body: (
            <ul>
              <li>The sender pays the agreed price to Zareguzo, which holds it in escrow. It is not paid to the traveller when it is received.</li>
              <li>Each handover is confirmed with a one-time code. Escrow is released to the traveller 24 hours after the collection handover, provided no dispute is open.</li>
              <li>Zareguzo keeps a service fee from the traveller’s payout, shown on our <Link href="/pricing">Pricing</Link> page. There is no charge to join.</li>
              <li>If an item is not delivered because of the traveller, or a dispute is decided in the sender’s favour, the sender is refunded.</li>
            </ul>
          ),
        },
        {
          id: "conduct",
          title: "Rules for everyone",
          body: (
            <ul>
              <li>Keep bookings and payments on Zareguzo. Arranging payment outside the platform removes escrow protection and may lead to suspension.</li>
              <li>Be respectful. Harassment, discrimination and threats are not allowed (see our <Link href="/equality-diversity">Equality &amp; Diversity</Link> policy).</li>
              <li>Do not use Zareguzo for anything illegal, including smuggling, money laundering or avoiding customs.</li>
            </ul>
          ),
        },
        {
          id: "disputes",
          title: "Disputes",
          body: (
            <p>
              If something goes wrong, open a dispute from the booking page within 24 hours of collection, or before collection if the delivery has stalled. The payment
              stays on hold while our team reviews the evidence from both people. We may decide in favour of the sender (refund), the traveller (release), or split the
              payment. Our decision on the escrowed payment does not affect any other legal rights you have.
            </p>
          ),
        },
        {
          id: "liability",
          title: "Our responsibility to you",
          body: (
            <>
              <p>
                We will provide the platform with reasonable care and skill. Because the carrying is done by travellers, we are not responsible for loss, damage or
                delay caused by a traveller, an airline, customs or events outside our control, except where we were at fault. Zareguzo does not provide insurance
                for items.
              </p>
              <p>
                Where we are at fault, our total liability for a booking is limited to the amount paid for that booking, except where the law does not allow this.
                Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or any other liability that cannot be limited
                by law, and nothing affects your statutory rights as a consumer.
              </p>
            </>
          ),
        },
        {
          id: "suspension",
          title: "Suspending or closing accounts",
          body: (
            <p>
              We may suspend or close an account that breaks these terms, puts others at risk or is used fraudulently. We will tell you why by email. You can close your
              account at any time from your dashboard or by emailing {mail}; any open bookings must be completed or cancelled first.
            </p>
          ),
        },
        {
          id: "law",
          title: "Changes and governing law",
          body: (
            <p>
              We may update these terms and will tell you about important changes before they apply. These terms are governed by the law of {SITE.governingLaw}, and the
              courts of {SITE.governingLaw} have jurisdiction. If you live elsewhere, you keep any protection given to you by the law of the country where you live.
            </p>
          ),
        },
        {
          id: "contact",
          title: "Contact us",
          body: <Contact />,
        },
      ]}
    />
  );
}
