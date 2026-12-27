import { Button, Heading, Text } from "@react-email/components";
import type { ReactElement } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { EmailTemplate, EmailTemplateData } from "../types";
import { emailCopy } from "./copy";
import { EmailLayout } from "./EmailLayout";

function fill(text: string, data: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => data[key] ?? "");
}

/** Builds the subject and React element for any template, in the chosen language. */
export function renderEmail<T extends EmailTemplate>(
  template: T,
  data: EmailTemplateData[T],
  locale: Locale,
  optOut: { unsubscribeUrl: string; manageUrl: string } | null = null,
): { subject: string; react: ReactElement } {
  const copy = emailCopy[template][locale];
  const values = data as unknown as Record<string, string>;
  const ctaUrl = copy.cta ? values[copy.cta.url] : undefined;

  const react = (
    <EmailLayout locale={locale} preview={fill(copy.preview, values)} optOut={optOut}>
      <Heading as="h1" style={{ fontSize: 22, fontWeight: 800, color: "#000000", margin: "0 0 16px" }}>
        {fill(copy.heading, values)}
      </Heading>
      {copy.paragraphs
        .map((p) => fill(p, values))
        .filter((p) => p.trim().length > 0)
        .map((p, i) => (
          <Text key={i} style={{ fontSize: 16, color: "#000000", margin: "0 0 14px", whiteSpace: "pre-line" }}>
            {p}
          </Text>
        ))}
      {copy.cta && ctaUrl ? (
        <Button
          href={ctaUrl}
          style={{
            display: "inline-block",
            marginTop: 8,
            padding: "12px 24px",
            borderRadius: 9999,
            backgroundColor: "#2563EB",
            backgroundImage: "linear-gradient(to right, #2563EB, #3B82F6)",
            color: "#FFFFFF",
            fontWeight: 700,
            fontSize: 16,
            textDecoration: "none",
          }}
        >
          {copy.cta.label}
        </Button>
      ) : null}
    </EmailLayout>
  );

  return { subject: fill(copy.subject, values), react };
}
