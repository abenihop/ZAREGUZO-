import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/content/Page";
import { SITE, companyLine, legalUpdatedAm } from "@/lib/site";
import { getTranslations } from "@/lib/i18n/server";
import { privacyAm } from "@/components/content/am/privacy";

export const generateMetadata = localizedMetadata(withShare("/privacy", {
  title: "Privacy Policy",
  description: "How Zareguzo collects, uses and protects personal data under UK GDPR and Ethiopia’s Personal Data Protection Proclamation No. 1321/2024.",
}), "meta.titles.privacy");

const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;

export default async function PrivacyPage() {
  const { locale } = await getTranslations();
  if (locale === "am") return <LegalPage updated={legalUpdatedAm()} {...privacyAm()} />;
  return (
    <LegalPage
      title="Privacy Policy"
      updated={SITE.legalUpdated}
      intro={
        <p>
          This policy explains what personal data Zareguzo collects, why, who we share it with and the rights you have. It applies to everyone who uses zareguzo.site,
          including senders, travellers, recipients named in a booking and hub staff. We follow the UK General Data Protection Regulation and the Data Protection Act 2018
          (“UK GDPR”), and Ethiopia’s Personal Data Protection Proclamation No. 1321/2024 (“the Proclamation”) for people in Ethiopia.
        </p>
      }
      sections={[
        {
          id: "who",
          title: "Who we are",
          body: (
            <>
              <p>
                The data controller is {companyLine()}. You can contact us, including about data protection, at {mail}
                {SITE.phone ? <> or on <a href={`tel:${SITE.phone}`}>{SITE.phoneDisplay}</a></> : null}.
                {SITE.icoNumber ? ` We are registered with the UK Information Commissioner’s Office under number ${SITE.icoNumber}.` : ""}
              </p>
            </>
          ),
        },
        {
          id: "data",
          title: "The data we collect",
          body: (
            <ul>
              <li><strong>Account details:</strong> your name, email address, phone number (optional), country, preferred language and whether you use Zareguzo as a sender, traveller or hub staff member.</li>
              <li><strong>Identity checks:</strong> the type and number of your ID document, its expiry date, a photo or scan of it, and a selfie (a photo of your face) that a reviewer compares with the ID photo. For Fayda, we store the 12-digit number. We also record whether you confirmed your visa and travel documents.</li>
              <li><strong>Trips and items:</strong> routes, dates, airline (optional), available weight and price; item descriptions, weights, photos and declared values.</li>
              <li><strong>Bookings and payments:</strong> agreed weight and price, payment method, payment references and status. We do not store card numbers.</li>
              <li><strong>Payout details (travellers):</strong> the account holder&apos;s name and the bank account or telebirr number you give us for your earnings. Only you and our payments team can see them, and every change is recorded.</li>
              <li><strong>Recipients:</strong> if you name someone to collect a parcel, their name, phone number and (optionally) email. We use them only for that booking: the traveller and hub staff see the name to check ID at collection, and the traveller sees the phone once the parcel is on its way. We delete the phone and email from the booking 90 days after delivery. We also keep the recipient in your saved recipients (up to 20) so you can pick them next time; only you can see that list, and you can remove anyone from it at any time on the Saved recipients page. Please tell the recipient you are sharing their details with us. After collecting, the recipient can add up to 3 photos of the parcel from their tracking link; the sender, the traveller and our team see them as proof of delivery, and we delete them 180 days after collection.</li>
              <li><strong>Travellers you follow:</strong> if you follow a traveller, we record that so we can email you when they post a trip. Only you can see who you follow.</li>
              <li><strong>Support requests:</strong> the topic, booking (if you choose one) and messages you exchange with our team when you ask for help from your dashboard. We use them only to help you, and delete closed requests 2 years after they are closed, or when you delete your account.</li>
              <li><strong>Business enquiries:</strong> the company, contact name, email, phone and details you send through the For Business form. We use them only to reply and discuss your needs, and delete them 2 years after the enquiry.</li>
              <li><strong>City requests:</strong> the city and email you give when you ask us to open a new route. We use them only to email you once when that route opens, and delete them 90 days after that email, or after 2 years if the route never opens.</li>
              <li><strong>Email settings:</strong> which optional emails you want (route alerts, unread message reminders, news and offers). We only send news and offers if you turn them on, and we record when you did. Every optional email has an unsubscribe link, and you can change your choices any time in your dashboard.</li>
              <li><strong>Text message reminders:</strong> if you turn them on, the mobile number you give and whether you chose SMS or WhatsApp, with the time you agreed. We use it only for trip and booking reminders, never marketing, and send it to our text message provider to deliver them. Our log keeps only a masked number. Reply STOP or switch them off in your dashboard at any time.</li>
              <li><strong>Route alerts:</strong> the routes, dates and weights you ask us to watch, and which trips we have emailed you about. You can pause or delete an alert at any time.</li>
          <li><strong>Invitations:</strong> your personal invite code, and, if you joined through someone&apos;s invite link, who invited you. The person who invited you sees only how many people joined with their link, how many are ID-verified and how many have booked, never your name or details. Our team uses this to run referral offers.</li>
              <li><strong>Messages:</strong> chat messages within a booking. Phone numbers and emails in messages are hidden automatically until both people agree to share contact details.</li>
              <li><strong>Handovers:</strong> the time and place of each drop-off and collection, a photo of the parcel, a signature and any notes.</li>
              <li><strong>Disputes and reviews:</strong> what you report, the evidence you upload, our decision, and ratings you give or receive. A sender&apos;s rating and comment about a traveller appear on the traveller&apos;s public profile with the sender&apos;s first name and initial, and the route. The profile shows the traveller&apos;s first name and initial, country, when they joined, completed deliveries, ratings and upcoming trips, never contact details. A traveller&apos;s rating, quick tags and comment about a sender appear on the sender&apos;s profile, which only signed-in members can see, with the traveller&apos;s first name and initial. We may hide reviews that break our rules.</li>
              <li><strong>Technical data:</strong> the cookies described in our <Link href="/cookies">Cookie Policy</Link>, and server logs such as IP address and browser type, kept for security.</li>
              <li><strong>Visitor statistics (only if you allow analytics in the cookie banner):</strong> cookieless counts of the pages viewed, the referring website, device type, country and site language, using a daily-changing code instead of your IP address (see our <Link href="/cookies#analytics">Cookie Policy</Link>). Kept for 13 months; not collected if you decline analytics or your browser sends Do Not Track or Global Privacy Control. Change your choice any time with Cookie settings at the bottom of every page.</li>
            </ul>
          ),
        },
        {
          id: "use",
          title: "How we use it, and our lawful bases",
          body: (
            <>
              <table>
                <thead>
                  <tr><th>Purpose</th><th>Lawful basis</th></tr>
                </thead>
                <tbody>
                  <tr><td>Creating your account, matching senders and travellers, running bookings, chat and handovers</td><td>Performing our contract with you</td></tr>
                  <tr><td>Checking identity and documents, preventing fraud and keeping members safe</td><td>Our legitimate interests in a safe marketplace, and legal obligations where they apply</td></tr>
                  <tr><td>Holding payments in escrow, releasing and refunding them, keeping financial records</td><td>Contract and legal obligation</td></tr>
                  <tr><td>Sending service emails (bookings, payments, ID checks, account changes)</td><td>Contract</td></tr>
                  <tr><td>Handling disputes, enforcing our Terms and keeping an audit log of important actions</td><td>Legitimate interests</td></tr>
                  <tr><td>Responding to lawful requests from authorities</td><td>Legal obligation</td></tr>
                </tbody>
              </table>
              <p>
                Where the Proclamation or another law requires your consent, we ask for it, and you can withdraw it at any time. We do not use your data for advertising,
                we do not sell it, and we do not use automated facial recognition: a trained person on our team compares your selfie with your ID photo by eye. We do not create face templates or other biometric data from your photos.
              </p>
            </>
          ),
        },
        {
          id: "sharing",
          title: "Who we share it with",
          body: (
            <ul>
              <li><strong>The other person in a booking:</strong> your display name (first name and initial), rating and booking details. Your phone and email are shared only after payment is in escrow and you both agree.</li>
              <li><strong>Hub staff:</strong> the booking details and names needed to confirm a handover. Hub staff who are trained as ID reviewers can also see the ID documents and selfies waiting for review, through links that expire after a few minutes.</li>
              <li><strong>Our service providers,</strong> who process data only on our instructions: Supabase (database, login and file storage), Vercel (website hosting), Resend (email delivery) and Sentry (error monitoring: when something breaks, it receives technical details such as the page, browser and error, with email addresses and phone numbers removed). If you turn on phone notifications, the short alert text (for example “New message from Dawit”) passes through your phone’s own notification service (Google for Android and Chrome, Apple for iPhone and Safari, Mozilla for Firefox) to reach you; you can turn them off at any time under Dashboard → Notifications. When card and mobile-money payments are added, the payment provider will receive the data needed to process your payment.</li>
              <li><strong>Authorities,</strong> such as the police, customs or regulators, when the law requires it or to protect someone’s safety.</li>
            </ul>
          ),
        },
        {
          id: "transfers",
          title: "International transfers",
          body: (
            <p>
              Zareguzo connects people in the UK, North America, Europe, the Gulf, Africa, Asia and Ethiopia, so data travels between these countries, and some of our providers
              process data in the United States or the European Economic Area. When data leaves the UK we use safeguards recognised by UK GDPR, such as adequacy regulations
              or the International Data Transfer Agreement. When data about people in Ethiopia is transferred abroad, we do so only as the Proclamation allows, with
              appropriate safeguards. Ask us at {mail} for details.
            </p>
          ),
        },
        {
          id: "retention",
          title: "How long we keep it",
          body: (
            <ul>
              <li><strong>ID document images and selfies:</strong> deleted automatically 30 days after upload. We keep the document type, number and result of the check while your account is open.</li>
              <li><strong>Dispute evidence:</strong> deleted 90 days after the dispute is resolved.</li>
              <li><strong>Bookings, payments and the audit log:</strong> kept while needed for the booking and any dispute, and for up to six years where we must keep financial and legal records.</li>
              <li><strong>Your account:</strong> kept until you ask us to close it. We then delete or anonymise your data, except records we must keep by law.</li>
            </ul>
          ),
        },
        {
          id: "rights",
          title: "Your rights",
          body: (
            <>
              <p>Under UK GDPR and the Proclamation, you can ask us to:</p>
              <ul>
                <li>give you a copy of your data;</li>
                <li>correct data that is wrong or incomplete;</li>
                <li>delete your data, or restrict how we use it;</li>
                <li>stop using your data where we rely on legitimate interests;</li>
                <li>send your data to you or another service in a usable format;</li>
                <li>withdraw consent you have given.</li>
              </ul>
              <p>
                You can download a copy of your data and delete your account yourself at any time from your dashboard, under{" "}
                <a href="/dashboard/account">Account and privacy</a>. When you delete your account we remove your profile, ID documents, route alerts,
                payout details and open posts, and block logging in; we keep records of past bookings and payments for up to 6 years with your name removed.
              </p>
              <p>
                For anything else, email {mail}. We reply within one month. If you are unhappy with our answer, you can complain to the UK Information Commissioner’s Office
                (<a href="https://ico.org.uk" rel="noreferrer">ico.org.uk</a>) or, in Ethiopia, to the Ethiopian Communications Authority, which supervises the Proclamation.
              </p>
            </>
          ),
        },
        {
          id: "security",
          title: "How we protect your data",
          body: (
            <p>
              Data is encrypted in transit. Access rules in our database mean members can only see their own data and the details of their own bookings. ID documents, selfies and
              dispute evidence are stored privately; only Zareguzo reviewers (and, for dispute evidence, administrators) can open them, through links that expire after a few minutes. Important actions, such as
              account suspensions and payment releases, are recorded in an audit log.
            </p>
          ),
        },
        {
          id: "age",
          title: "Age",
          body: <p>You must be 18 or over to use Zareguzo. We do not knowingly collect data about children.</p>,
        },
        {
          id: "changes",
          title: "Changes to this policy",
          body: <p>We will update this page when our practices change and, for important changes, tell you by email before they take effect.</p>,
        },
      ]}
    />
  );
}
