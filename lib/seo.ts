import { publicEnv } from "@/lib/env";
import { SITE } from "@/lib/site";

/** schema.org helpers. Placeholder company details (phone, address, numbers) are left out on purpose. */
export const siteUrl = () => publicEnv.appUrl().replace(/\/$/, "");

export function organizationLd() {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${url}/#organization`,
    name: SITE.name,
    legalName: SITE.legalName,
    url,
    logo: `${url}/brand/logo.png`,
    email: SITE.email,
    slogan: "Send it with today's journey.",
    description:
      "Peer-to-peer parcel delivery to and from Ethiopia: senders are matched with ID-verified travellers already flying the route, and payment is held in escrow until collection.",
    areaServed: ["GB", "US", "CA", "DE", "SE", "PL", "AE", "SA", "ZA", "ET"],
    contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", email: SITE.email, availableLanguage: ["English", "Amharic"] }],
  };
}

export function websiteLd() {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${url}/#website`,
    name: SITE.name,
    url,
    inLanguage: ["en", "am"],
    publisher: { "@id": `${url}/#organization` },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${url}${it.path}` })),
  };
}

export function faqLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}
