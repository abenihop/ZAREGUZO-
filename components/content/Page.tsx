import type { LucideIcon } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import { Photo, type PhotoKey } from "@/components/ui/Photo";
import Link from "next/link";
import { CtaBackdrop } from "@/components/ui/CtaBackdrop";
import { getTranslations } from "@/lib/i18n/server";

/** Shared building blocks for content and legal pages. */

export function PageHero({
  pill,
  title,
  intro,
  tint = "bg-tint-blue",
  photo,
  children,
}: {
  pill?: string;
  title: string;
  intro?: string;
  tint?: string;
  photo?: PhotoKey;
  children?: React.ReactNode;
}) {
  return (
    <section className={`border-b border-line ${tint}`}>
      <div className={`container-page py-12 lg:py-16 ${photo ? "grid items-center gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-12" : ""}`}>
        <div>
        {pill && (
          <p className="inline-flex rounded-full bg-white px-3 py-1.5 text-xs font-bold tracking-wide text-brand-700 ring-1 ring-brand-500/20">
            {pill}
          </p>
        )}
        <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg text-ink-muted">{intro}</p>}
        {children}
        </div>
        {photo && (
          <div className="relative aspect-[16/10] overflow-hidden rounded-[20px] bg-tint-blue shadow-card-hover">
            <Photo name={photo} priority sizes="(min-width: 1024px) 40vw, 100vw" />
          </div>
        )}
      </div>
    </section>
  );
}

export function Section({ id, title, intro, icon, children, className = "" }: { id?: string; title: string; intro?: string; icon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`scroll-mt-24 py-12 lg:py-16 ${className}`}>
      <div className="container-page">
        <h2 className="flex items-center gap-3 text-2xl font-extrabold sm:text-3xl">
          {icon && <IconBox icon={icon} size="lg" />}
          {title}
        </h2>
        {intro && <p className="mt-2 max-w-2xl text-ink-muted">{intro}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </section>
  );
}

export function CardGrid({ items, icons, tone = "blue" }: { items: { icon?: LucideIcon; title: string; body: string }[]; icons?: LucideIcon[]; tone?: "blue" | "green" }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-reveal-stagger>
      {items.map((i, n) => {
        const Icon = i.icon ?? icons?.[n];
        return (
        <li key={i.title} className="card p-5">
          {Icon && <IconBox icon={Icon} tone={tone} />}
          <h3 className={`${Icon ? "mt-4" : "mt-0"} text-lg font-bold`}>{i.title}</h3>
          <p className="mt-1 text-ink-muted">{i.body}</p>
        </li>
        );
      })}
    </ul>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="max-w-3xl space-y-3">
      {items.map((f) => (
        <details key={f.q} className="group rounded-card border border-line bg-white">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-bold">
            {f.q}
            <span aria-hidden className="text-xl text-ink-muted transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="border-t border-line px-4 py-3 text-ink-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function CtaBand({ title, body, href, label, secondary }: { title: string; body?: string; href: string; label: string; secondary?: { href: string; label: string } }) {
  return (
    <section className="py-12 lg:py-16">
      <div className="container-page">
        <div className="relative isolate overflow-hidden rounded-card bg-[#0B1220] px-6 py-10 text-center text-white sm:px-10">
          <CtaBackdrop />
          <h2 className="text-2xl font-extrabold sm:text-3xl">{title}</h2>
          {body && <p className="mx-auto mt-3 max-w-xl text-white/80">{body}</p>}
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href={href} className="btn-primary w-full sm:w-auto">
              {label}
            </Link>
            {secondary && (
              <Link href={secondary.href} className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-white/40 px-6 font-semibold text-white hover:bg-white/10 sm:w-auto">
                {secondary.label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Shown in Amharic mode on pages that are only written in English. */
export async function EnglishOnlyNotice() {
  const { t, locale } = await getTranslations();
  if (locale !== "am") return null;
  return (
    <div className="container-page pt-6">
      <p className="rounded-card border border-info/20 bg-info-bg px-4 py-3 text-sm font-medium text-info">{t("common.englishOnly")}</p>
    </div>
  );
}

export type LegalSection = { id: string; title: string; body: React.ReactNode };

/** Legal page: title, last-updated date, contents list and numbered sections. */
export async function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: React.ReactNode; sections: LegalSection[] }) {
  const { t, locale } = await getTranslations();
  return (
    <>
      {locale === "am" && (
        <div className="container-page pt-6">
          <p className="rounded-card border border-info/20 bg-info-bg px-4 py-3 text-sm font-medium text-info">{t("common.legalTranslation")}</p>
        </div>
      )}
      <article className="container-page py-10 lg:py-14">
        <h1 className="text-3xl font-extrabold sm:text-4xl lg:text-5xl">{title}</h1>
        <p className="mt-2 text-sm text-ink-muted">{t("common.lastUpdated", { date: updated })}</p>
        <div className="mt-8 grid gap-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <nav aria-label={t("common.contents")} className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">{t("common.contents")}</p>
            <ol className="mt-2 space-y-0.5 text-sm">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="inline-flex min-h-11 items-center text-ink-muted hover:text-brand-600">
                    {i + 1}. {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="legal max-w-3xl">
            <div className="text-lg text-ink-muted">{intro}</div>
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 pt-8">
                <h2 className="text-xl font-extrabold sm:text-2xl">
                  {i + 1}. {s.title}
                </h2>
                <div className="mt-3 space-y-3">{s.body}</div>
              </section>
            ))}
          </div>
        </div>
      </article>
    </>
  );
}
