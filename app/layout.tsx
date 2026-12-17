import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Ethiopic } from "next/font/google";
import { LanguageProvider } from "@/components/i18n/LanguageProvider";
import { getTranslations } from "@/lib/i18n/server";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const notoEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic", "latin"],
  display: "swap",
  variable: "--font-noto-ethiopic",
});

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.appUrl()),
  title: {
    default: "Zareguzo — Send it with today's journey.",
    template: "%s · Zareguzo",
  },
  description:
    "Peer-to-peer parcel delivery from the UK, US and Dubai to Addis Ababa. Connect with ID-verified travellers already flying your route. Payment protected by escrow.",
  applicationName: "Zareguzo",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { locale, messages } = await getTranslations();

  return (
    <html lang={locale} className={`${inter.variable} ${notoEthiopic.variable}`}>
      <body>
        <LanguageProvider locale={locale} messages={messages}>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
