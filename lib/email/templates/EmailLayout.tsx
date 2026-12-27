import { Body, Container, Head, Hr, Html, Link, Preview, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n/config";

const fontStack = (locale: Locale) =>
  locale === "am"
    ? "'Noto Sans Ethiopic', Nyala, 'Abyssinica SIL', 'Segoe UI', Arial, sans-serif"
    : "Inter, 'Segoe UI', Helvetica, Arial, sans-serif";

/** Shared shell for every Zareguzo email: logo, content card, footer. */
export function EmailLayout({
  locale,
  preview,
  children,
  optOut = null,
}: {
  locale: Locale;
  preview: string;
  children: ReactNode;
  optOut?: { unsubscribeUrl: string; manageUrl: string } | null;
}) {
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: "#F8FAFC", margin: 0, padding: "24px 0", fontFamily: fontStack(locale) }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", padding: "0 16px" }}>
          <Section style={{ padding: "8px 0 16px" }}>
            <Text style={{ fontSize: 22, fontWeight: 800, color: "#000000", margin: 0 }}>✈️ Zareguzo</Text>
          </Section>
          <Section
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E2E8F0",
              borderRadius: 12,
              padding: "28px 24px",
              lineHeight: locale === "am" ? 1.7 : 1.5,
            }}
          >
            {children}
          </Section>
          <Hr style={{ borderColor: "#E2E8F0", margin: "24px 0 12px" }} />
          <Text style={{ fontSize: 12, color: "#4B5563", margin: 0 }}>
            {locale === "am" ? "በዛሬው ጉዞ ይላኩት።" : "Send it with today's journey."}
          </Text>
          <Text style={{ fontSize: 12, color: "#4B5563", margin: "4px 0 0" }}>
            © 2026 Zareguzo Ltd · Registered in England &amp; Wales ·{" "}
            <Link href="mailto:info@zareguzo.site" style={{ color: "#2563EB" }}>
              info@zareguzo.site
            </Link>
          </Text>
          {optOut && (
            <Text style={{ fontSize: 12, color: "#4B5563", margin: "8px 0 0" }}>
              {locale === "am" ? "እነዚህን ኢሜይሎች ማግኘት አይፈልጉም? " : "Don't want these emails? "}
              <Link href={optOut.unsubscribeUrl} style={{ color: "#2563EB" }}>
                {locale === "am" ? "ከዚህ ዓይነት ኢሜይል ይውጡ" : "Unsubscribe"}
              </Link>
              {" · "}
              <Link href={optOut.manageUrl} style={{ color: "#2563EB" }}>
                {locale === "am" ? "የኢሜይል ቅንብሮች" : "Email settings"}
              </Link>
            </Text>
          )}
        </Container>
      </Body>
    </Html>
  );
}
