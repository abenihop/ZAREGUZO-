"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, Menu, Search, X } from "lucide-react";
import { openSearch } from "@/lib/search/open";
import { Logo } from "./Logo";
import { LanguageToggle } from "@/components/i18n/LanguageToggle";
import { useT } from "@/components/i18n/LanguageProvider";
import { MAIN_NAV } from "@/lib/site";
import { NotificationBell } from "@/components/notifications/NotificationBell";

export function Navbar({ signedIn = false }: { signedIn?: boolean }) {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Lock page scroll while the drawer is open; close on Escape.
  useEffect(() => {
    if (!open) return;
    const trigger = menuButton.current;
    // Lock both <html> and <body>: iOS Safari ignores overflow on body alone.
    const html = document.documentElement;
    const prev = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    // Hides the bottom bar and support button while the menu is open (globals.css).
    html.dataset.drawerOpen = "";
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      // Keep Tab inside the open menu (it is a modal dialog).
      if (e.key !== "Tab") return;
      const box = document.getElementById("mobile-drawer");
      const f = box ? [...box.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null) : [];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !box!.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !box!.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      [html.style.overflow, document.body.style.overflow] = prev;
      delete html.dataset.drawerOpen;
      window.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [open]);

  // Close the drawer if the viewport grows past the mobile breakpoint.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const close = () => setOpen(false);
  const primary = signedIn ? { href: "/dashboard", label: t("nav.dashboard") } : { href: "/signup", label: t("nav.getStarted") };

  return (
    <header className="sticky top-0 z-40 print:hidden border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="container-page flex min-h-16 items-center justify-between gap-3">
        <Logo />

        <nav aria-label={t("nav.mainMenu")} className="hidden lg:block">
          <ul className="flex items-center xl:gap-2">
            {MAIN_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-md px-1.5 text-[13px] font-medium transition-colors hover:text-brand-600 xl:px-2.5 xl:text-sm ${
                    isActive(item.href) ? "text-brand-600" : "text-ink"
                  }`}
                >
                  {t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-0 min-[400px]:gap-1 sm:gap-2">
          <button
            type="button"
            onClick={openSearch}
            aria-label={t("nav.search")}
            aria-keyshortcuts="/"
            data-testid="nav-search"
            className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg text-ink hover:bg-surface hover:text-brand-600 max-[399px]:hidden 2xl:justify-start 2xl:border 2xl:border-line 2xl:px-3 2xl:text-sm 2xl:text-ink-muted"
          >
            <Search aria-hidden className="h-5 w-5 2xl:h-4 2xl:w-4" />
            <span className="hidden 2xl:inline">{t("nav.search")}</span>
            <kbd className="hidden rounded border border-line bg-surface px-1.5 font-sans text-xs 2xl:inline">/</kbd>
          </button>
          <LanguageToggle compact className="inline-flex sm:hidden lg:inline-flex xl:hidden" />
          <LanguageToggle className="hidden sm:inline-flex lg:hidden xl:inline-flex" />
          {signedIn && <NotificationBell />}
          {!signedIn && (
          <Link
            href="/login"
            className="hidden min-h-11 items-center whitespace-nowrap rounded-md px-3 text-sm font-semibold hover:text-brand-600 xl:inline-flex"
          >
            {t("nav.login")}
          </Link>
          )}
          <Link href={primary.href} className="btn-primary hidden whitespace-nowrap px-4 text-sm lg:inline-flex xl:px-5">
            {primary.label}
          </Link>
          <button
            ref={menuButton}
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-controls="mobile-drawer"
            aria-label={t("nav.openMenu")}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-surface lg:hidden"
          >
            <Menu aria-hidden className="h-6 w-6" />
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={t("nav.mainMenu")}
          className="fixed inset-0 z-50 flex h-dvh flex-col overflow-y-auto bg-white lg:hidden"
        >
          <div className="container-page flex min-h-16 items-center justify-between border-b border-line">
            <Logo onClick={close} />
            <button
              ref={closeButton}
              type="button"
              onClick={close}
              aria-label={t("nav.closeMenu")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-surface"
            >
              <X aria-hidden className="h-6 w-6" />
            </button>
          </div>

          <nav className="container-page flex flex-1 flex-col py-4">
            <ul className="flex flex-col">
              {MAIN_NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={close}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={`flex min-h-12 items-center border-b border-line/70 text-lg font-semibold ${
                      isActive(item.href) ? "text-brand-600" : "text-ink"
                    }`}
                  >
                    {t(item.label)}
                  </Link>
                </li>
              ))}
            </ul>

            <hr className="my-6 border-line" />
            <button
              type="button"
              onClick={() => {
                close();
                openSearch();
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 text-left text-base text-ink-muted"
              data-testid="drawer-search"
            >
              <Search aria-hidden className="h-5 w-5" /> {t("nav.searchPlaceholder")}
            </button>
            {signedIn && (
              <Link
                href="/dashboard/notifications"
                onClick={close}
                data-testid="drawer-notifications"
                className="mt-3 flex min-h-12 items-center gap-3 rounded-xl border border-line px-4 text-base font-semibold text-ink"
              >
                <Bell aria-hidden className="h-5 w-5 text-ink-muted" /> {t("nav.notifications")}
              </Link>
            )}
            <div className="mt-4">
              <LanguageToggle className="inline-flex text-base" />
            </div>
            <div className="mt-6 flex flex-col gap-3 pb-8">
              {!signedIn && (
                <Link href="/login" onClick={close} className="btn-secondary w-full">
                  {t("nav.login")}
                </Link>
              )}
              <Link href={primary.href} onClick={close} className="btn-primary w-full">
                {primary.label}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
