import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";
import { SITE } from "@/lib/site";
import { Photo } from "@/components/ui/Photo";

export async function Story() {
  const { t } = await getTranslations();
  const credit = SITE.welcomeCreditActive;

  return (
    <section className="bg-surface" aria-labelledby="story-title">
      <div className="container-page grid items-center gap-8 py-12 lg:grid-cols-[1.3fr_1fr] lg:gap-12 lg:py-16">
        <div>
          <h2 id="story-title" className="text-2xl font-extrabold sm:text-3xl lg:text-4xl">
            {t("home.story.title")}
          </h2>
          {t.list("home.story.paragraphs").map((p) => (
            <p key={p} className="mt-4 text-lg text-ink-muted">
              {p}
            </p>
          ))}
          <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-card bg-tint-blue">
            <Photo name="portraitMan" position="50% 40%" sizes="(min-width: 1024px) 55vw, 100vw" />
          </div>
        </div>

        <div className="rounded-card border border-line bg-white p-6 shadow-card-hover sm:p-8">
          <span className="badge-warning text-sm">{t(credit ? "home.story.creditSub" : "home.story.freeSub")}</span>
          <p className="mt-3 text-2xl font-extrabold sm:text-3xl">{t(credit ? "home.story.creditBadge" : "home.story.freeBadge")}</p>
          <p className="mt-2 text-ink-muted">{t(credit ? "home.story.creditBody" : "home.story.freeBody")}</p>
          <Link href={credit ? "/signup" : "/post/item"} className="btn-primary mt-6 w-full text-center">
            {t(credit ? "cta.claimCredit" : "cta.sendFirst")}
          </Link>
        </div>
      </div>
    </section>
  );
}
