import { LanguageToggle } from "@/components/i18n/LanguageToggle";
import { getTranslations } from "@/lib/i18n/server";

// Temporary holding page until the full homepage lands in Step 2.
export default async function HomePage() {
  const { t } = await getTranslations();

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="container-page flex min-h-16 items-center justify-between gap-4">
          <span className="text-xl font-extrabold tracking-tight">
            <span aria-hidden>✈️ </span>Zareguzo
          </span>
          <LanguageToggle />
        </div>
      </header>

      <section className="container-page flex flex-1 flex-col items-start justify-center gap-6 py-16">
        <span className="badge-warning">{t("common.comingSoon")}</span>
        <h1 className="max-w-3xl text-3xl font-extrabold leading-tight sm:text-4xl lg:text-6xl">
          {t("hero.title")}
        </h1>
        <p className="max-w-2xl text-lg text-ink-muted">{t("hero.subtitle")}</p>
        <p className="font-semibold">{t("brand.tagline")}</p>
      </section>

      <footer className="border-t border-line py-6 text-sm text-ink-muted">
        <div className="container-page">
          © 2026 Zareguzo Ltd · Registered in England &amp; Wales ·{" "}
          <a className="underline hover:text-brand-600" href="mailto:info@zareguzo.site">
            info@zareguzo.site
          </a>
        </div>
      </footer>
    </main>
  );
}
