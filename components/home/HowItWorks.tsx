import Link from "next/link";
import { Check, CheckCircle2, Package, PackagePlus, Plane, ShieldCheck, Users } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import { getTranslations } from "@/lib/i18n/server";
import { Photo } from "@/components/ui/Photo";

const STEPS = [
  { key: "post", icon: PackagePlus, photo: "sealingBox" },
  { key: "match", icon: Users, photo: "laptop" },
  { key: "handoff", icon: ShieldCheck, photo: "handover" },
  { key: "deliver", icon: CheckCircle2, photo: "deliverPhone" },
] as const;

export async function HowItWorks() {
  const { t } = await getTranslations();

  return (
    <section id="how-it-works" className="bg-surface" aria-labelledby="how-title">
      <div className="container-page py-12 lg:py-16">
        <h2 id="how-title" className="text-2xl font-extrabold sm:text-3xl lg:text-4xl">
          {t("howItWorks.title")}
        </h2>

        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-reveal-stagger>
          {STEPS.map((s, i) => (
            <li key={s.key} className="card relative overflow-hidden bg-white">
              <div className="relative aspect-[16/10] bg-tint-blue">
                <Photo name={s.photo} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
              </div>
              <div className="p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-brand-600">{String(i + 1).padStart(2, "0")}</span>
                <IconBox icon={s.icon} size="lg" />
              </div>
              <h3 className="mt-3 text-xl font-bold">
                {t(`howItWorks.steps.${s.key}.title`)}
                {i < STEPS.length - 1 && (
                  <span aria-hidden className="ml-2 hidden text-ink-muted lg:inline">
                    ›
                  </span>
                )}
              </h3>
              <p className="mt-2 text-ink-muted">{t(`howItWorks.steps.${s.key}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-6 grid gap-4 md:grid-cols-2" data-reveal-stagger>
          {(
            [
              { title: "howItWorks.forTravellers.title", body: "howItWorks.forTravellers.body", points: "home.how.travellerPoints", cta: "home.how.travellerCta", href: "/signup?role=traveler&next=/post/trip", icon: Plane, photo: "portraitTraveller", pos: "50% 30%" },
              { title: "howItWorks.forSenders.title", body: "howItWorks.forSenders.body", points: "home.how.senderPoints", cta: "home.how.senderCta", href: "/live-journeys", icon: Package, photo: "portraitWoman", pos: "50% 25%" },
            ] as const
          ).map((card) => (
            <div key={card.title} className="card flex flex-col overflow-hidden bg-white">
              <div className="relative aspect-[16/7] bg-tint-blue">
                <Photo name={card.photo} position={card.pos} sizes="(min-width: 768px) 50vw, 100vw" />
              </div>
              <div className="flex flex-1 flex-col p-6 sm:p-8">
              <h3 className="flex items-center gap-3 text-xl font-extrabold">
                <IconBox icon={card.icon} />
                {t(card.title)}
              </h3>
              <p className="mt-2 text-ink-muted">{t(card.body)}</p>
              <ul className="mt-4 flex-1 space-y-2">
                {t.list(card.points).map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-success" />
                    {p}
                  </li>
                ))}
              </ul>
              <Link href={card.href} className="btn-primary mt-6 w-full sm:w-auto sm:self-start">
                {t(card.cta)}
              </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
