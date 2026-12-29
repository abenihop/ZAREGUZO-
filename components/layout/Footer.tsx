import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { Logo } from "./Logo";
import { SocialIcons } from "./SocialIcons";
import { LanguageToggle } from "@/components/i18n/LanguageToggle";
import { getTranslations } from "@/lib/i18n/server";
import { FOOTER_NAV, SITE } from "@/lib/site";
import { CookieSettingsLink } from "@/components/consent/CookieSettingsLink";

export async function Footer() {
  const { t } = await getTranslations();

  return (
    <footer className="border-t border-line bg-surface print:hidden">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:py-16">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-ink-muted">{t("footer.description")}</p>
          <ul className="mt-5 space-y-1 text-sm">
            <li>
              <a href={`mailto:${SITE.email}`} className="inline-flex min-h-11 items-center gap-2 hover:text-brand-600">
                <Mail aria-hidden className="h-4 w-4 text-ink-muted" /> {SITE.email}
              </a>
            </li>
            <li className="inline-flex min-h-11 items-center gap-2">
              <Phone aria-hidden className="h-4 w-4 text-ink-muted" />
              {SITE.phone ? (
                <a href={`tel:${SITE.phone}`} className="inline-flex min-h-11 items-center hover:text-brand-600">
                  {SITE.phoneDisplay ?? SITE.phone}
                </a>
              ) : (
                <span className="text-ink-muted">+44 · {t("footer.phoneSoon")}</span>
              )}
            </li>
          </ul>
          <div className="mt-4">
            <SocialIcons label={t("footer.social")} comingSoon={t("footer.comingSoon")} />
          </div>
        </div>

        {FOOTER_NAV.map((group) => (
          <nav key={group.title} aria-label={t(group.title)}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">{t(group.title)}</h2>
            <ul className="mt-3">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="inline-flex min-h-11 items-center text-sm hover:text-brand-600">
                    {t(item.label)}
                  </Link>
                </li>
              ))}
              {group.title === "footer.legal" && (
                <li>
                  <CookieSettingsLink className="inline-flex min-h-11 items-center text-left text-sm hover:text-brand-600" />
                </li>
              )}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-3 py-5 text-sm text-ink-muted md:flex-row md:items-center md:justify-between">
          <p>{t("footer.copyright")}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <LanguageToggle />
            <p className="inline-flex items-center gap-2">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-success" /> {t("footer.status")}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
