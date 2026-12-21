import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { getTranslations } from "@/lib/i18n/server";

/** Public marketing pages: sticky navbar, content, footer. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getTranslations();
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:shadow-card-hover"
      >
        {t("nav.skipToContent")}
      </a>
      <Navbar />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <Footer />
    </>
  );
}
