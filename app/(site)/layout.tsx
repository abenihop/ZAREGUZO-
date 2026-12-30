import { Toaster } from "@/components/ui/Toaster";
import { Suspense } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SupportWidget } from "@/components/support/SupportWidget";
import { BackToTop } from "@/components/layout/BackToTop";
import { NavHistory } from "@/components/nav/BackButton";
import { CookieConsent } from "@/components/consent/CookieConsent";
import { MobileActionBar } from "@/components/layout/MobileActionBar";
import { SearchDialog } from "@/components/search/SearchDialog";
import { getTranslations } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/auth/session";

/** Public marketing pages: sticky navbar, content, footer. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [{ t }, user] = await Promise.all([getTranslations(), getCurrentUser().catch(() => null)]);
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:shadow-card-hover"
      >
        {t("nav.skipToContent")}
      </a>
      <Navbar signedIn={Boolean(user?.profile)} />
      <main id="main" tabIndex={-1} className="min-h-[60vh] outline-none">
        {children}
      </main>
      <Footer />
      <Suspense fallback={null}>
        <MobileActionBar />
      </Suspense>
      <BackToTop />
      <NavHistory />
      <SupportWidget />
      <SearchDialog />
      <CookieConsent />
      <Toaster />
    </>
  );
}
