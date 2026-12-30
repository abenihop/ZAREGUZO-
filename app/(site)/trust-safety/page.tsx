import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import { Photo } from "@/components/ui/Photo";
import type { Metadata } from "next";
import { BadgeCheck, Ban, IdCard, KeyRound, Mail, MessageSquareLock, Plane, Scale, ShieldCheck, Star } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import { getTranslations } from "@/lib/i18n/server";
import { SITE } from "@/lib/site";
import { CardGrid, PageHero, Section } from "@/components/content/Page";

export const generateMetadata = localizedMetadata(withShare("/trust-safety", {
  title: "Trust & Safety",
  description: "ID-verified members, escrow-protected payments, handover codes and the list of items travellers will not carry.",
}), "meta.titles.trustSafety");

export default async function TrustSafetyPage() {
  const { t } = await getTranslations();
  return (
    <>
      <PageHero pill={t("pages.trust.pill")} title={t("pages.trust.title")} intro={t("pages.trust.intro")} tint="bg-tint-green" />
      <Section title={t("pages.trust.title")} icon={BadgeCheck}>
        <CardGrid items={t.items<{ title: string; body: string }>("pages.trust.pillars")} icons={[IdCard, ShieldCheck, KeyRound, MessageSquareLock, Scale, Star]} />
      </Section>

      <Section id="escrow" title={t("escrow.title")} icon={ShieldCheck} intro={t("escrow.body")} className="bg-surface">
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
          <ol className="max-w-3xl space-y-3">
            {t.list("escrow.steps").map((s, i) => (
              <li key={s} className="flex gap-3 rounded-card border border-line bg-white p-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success text-sm font-bold text-white">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <div className="relative aspect-[16/10] overflow-hidden rounded-card bg-tint-blue">
              <Photo name="handover" sizes="(min-width: 1024px) 30vw, 50vw" />
            </div>
            <div className="relative aspect-[16/10] overflow-hidden rounded-card bg-tint-blue">
              <Photo name="deliverPhone" sizes="(min-width: 1024px) 30vw, 50vw" />
            </div>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-ink-muted">{t("escrow.disputeNote")}</p>
      </Section>

      <Section id="prohibited-items" title={t("prohibited.title")} icon={Ban} intro={t("prohibited.intro")}>
        <ul className="grid gap-3 md:grid-cols-2">
          {t.list("prohibited.items").map((item) => (
            <li key={item} className="flex gap-3 rounded-card border border-danger/20 bg-danger-bg p-4">
              <Ban aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-3xl text-sm text-ink-muted">{t("prohibited.footnote")}</p>
      </Section>

      <Section title={t("pages.trust.kycTitle")} icon={IdCard} className="bg-surface">
        <div className="grid gap-4 lg:gap-6 lg:grid-cols-2">
          <p className="rounded-card border border-line bg-white p-5">{t("pages.trust.kycBody")}</p>
          <div className="rounded-card border border-line bg-white p-5">
            <h3 className="h3-card flex items-center gap-3"><IconBox icon={Plane} />{t("pages.trust.travellerTitle")}</h3>
            <p className="mt-1 text-ink-muted">{t("pages.trust.travellerBody")}</p>
          </div>
        </div>
      </Section>

      <Section id="report" title={t("pages.trust.reportTitle")} intro={t("pages.trust.reportBody")}>
        <a href={`mailto:${SITE.email}?subject=${encodeURIComponent("Safety concern")}`} className="btn-primary w-full sm:w-auto">
          <Mail aria-hidden className="h-4 w-4" /> {SITE.email}
        </a>
      </Section>
    </>
  );
}
