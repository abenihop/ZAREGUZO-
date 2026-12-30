import { localizedMetadata } from "@/lib/i18n/metadata";
import { withShare } from "@/lib/share-meta";
import { KeyRound, Package, Plane, ShieldCheck } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import type { Metadata } from "next";
import { getTranslations } from "@/lib/i18n/server";
import { CtaBand, Faq, PageHero, Section } from "@/components/content/Page";

export const generateMetadata = localizedMetadata(withShare("/how-it-works", {
  title: "How It Works",
  description: "Post your item, match with an ID-verified traveller on your route, hand over with a one-time code, and pay through escrow.",
}), "meta.titles.howItWorks");

type Step = { title: string; body: string };

function Steps({ steps, tint }: { steps: Step[]; tint: string }) {
  return (
    <ol className="grid gap-4 lg:gap-6 sm:grid-cols-2 lg:grid-cols-5">
      {steps.map((s, i) => (
        <li key={s.title} className={`rounded-card border border-line p-5 ${tint}`}>
          <p className="text-sm font-extrabold text-brand-600">{String(i + 1).padStart(2, "0")}</p>
          <h3 className="h3-card mt-1">{s.title}</h3>
          <p className="mt-1 text-ink-muted">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

export default async function HowItWorksPage() {
  const { t } = await getTranslations();
  return (
    <>
      <PageHero pill={t("pages.how.pill")} title={t("pages.how.title")} intro={t("pages.how.intro")} />
      <Section id="senders" title={t("pages.how.sendersTitle")} icon={Package}>
        <Steps steps={t.items<Step>("pages.how.senders")} tint="bg-tint-blue" />
      </Section>
      <Section id="travellers" title={t("pages.how.travellersTitle")} icon={Plane} className="bg-surface">
        <Steps steps={t.items<Step>("pages.how.travellers")} tint="bg-white" />
      </Section>
      <Section id="escrow" title={t("escrow.title")} icon={ShieldCheck} intro={t("escrow.body")}>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {t.list("escrow.steps").map((s, i) => (
            <li key={s} className="flex gap-3 rounded-card border border-line bg-tint-green p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success text-sm font-bold text-white">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-3xl text-ink-muted">{t("escrow.disputeNote")}</p>
        <div className="mt-8 max-w-3xl rounded-card border border-line bg-surface p-5">
          <h3 className="h3-card flex items-center gap-3"><IconBox icon={KeyRound} tone="white" />{t("pages.how.codesTitle")}</h3>
          <p className="mt-1 text-ink-muted">{t("pages.how.codesBody")}</p>
        </div>
      </Section>
      <Section id="faq" title={t("pages.how.faqTitle")} className="bg-surface">
        <Faq items={t.items<{ q: string; a: string }>("pages.how.faq")} />
      </Section>
      <CtaBand title={t("pages.how.cta")} body={t("pages.how.ctaBody")} href="/post/item" label={t("hero.sendItem")} secondary={{ href: "/post/trip", label: t("hero.earn") }} />
    </>
  );
}
