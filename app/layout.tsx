import { SHARE_DESCRIPTION, SHARE_IMAGE, SHARE_TITLE } from "@/lib/share-meta";
import type { Metadata, Viewport } from "next";
import { RevealScript } from "@/components/layout/RevealScript";
import { Inter, Noto_Sans_Ethiopic } from "next/font/google";
import { SITE } from "@/lib/site";
import { LanguageProvider } from "@/components/i18n/LanguageProvider";
import { PageTracker } from "@/components/analytics/PageTracker";
import { InstallPrompt } from "@/components/app/InstallPrompt";
import { getTranslations } from "@/lib/i18n/server";
import { publicEnv } from "@/lib/env";
import "./globals.css";
import { JsonLd } from "@/components/seo/JsonLd";
import { organizationLd, websiteLd } from "@/lib/seo";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const notoEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic", "latin"],
  display: "swap",
  variable: "--font-noto-ethiopic",
});

const BASE_METADATA: Metadata = {
  metadataBase: new URL(publicEnv.appUrl()),
  title: {
    default: "Zareguzo — Send it with today's journey.",
    template: "%s · Zareguzo",
  },
  description:
    "Peer-to-peer parcel delivery to and from Addis Ababa: the UK, US, Canada, Europe, the Gulf, Africa and Asia. Connect with ID-verified travellers already flying your route. Payment protected by escrow.",
  applicationName: "Zareguzo",
  // Default share preview for every page that doesn't set its own.
  openGraph: { type: "website", siteName: "Zareguzo", locale: "en_GB", alternateLocale: ["am_ET"], title: SHARE_TITLE, description: SHARE_DESCRIPTION, images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image", title: SHARE_TITLE, description: SHARE_DESCRIPTION, images: [SHARE_IMAGE.url] },
  appleWebApp: { capable: true, title: "Zareguzo", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

/** Tab titles follow the visitor's language: "Pricing · Zareguzo" / "ዋጋ · ዛሬጉዞ". */
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getTranslations();
  if (locale !== "am") return BASE_METADATA;
  return { ...BASE_METADATA, title: { default: t("meta.titles.home"), template: `%s · ${t("brand.name")}` } };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { locale, messages } = await getTranslations();
  // Long page copy (How It Works, Pricing, Trust & Safety, Help) is rendered on
  // the server only, so it is not sent to the browser with every page.
  const { pages: _serverOnly, ...clientMessages } = messages;
  // While the welcome credit is switched off, don't ship its wording to the browser at all.
  if (!SITE.welcomeCreditActive) {
    const { promo: _promo, ...hero } = clientMessages.hero;
    const { claimCredit: _claim, ...cta } = clientMessages.cta;
    const { creditBadge: _b, creditSub: _s, creditBody: _c, ...story } = clientMessages.home.story;
    Object.assign(clientMessages, { hero, cta, home: { ...clientMessages.home, story } });
  }

  return (
    <html lang={locale} className={`${inter.variable} ${notoEthiopic.variable}`} suppressHydrationWarning>
      <body>
        <RevealScript />
        <JsonLd data={[organizationLd(), websiteLd()]} />
        <LanguageProvider locale={locale} messages={clientMessages as typeof messages}>
          {children}
          <InstallPrompt />
        </LanguageProvider>
        <PageTracker />
      </body>
    </html>
  );
}
