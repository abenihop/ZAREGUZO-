"use client";

import { createContext, useContext, useMemo, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/dictionaries";
import { createTranslator, type Translator } from "@/lib/i18n/translate";
import { setLanguage } from "@/lib/i18n/actions";

type LanguageContextValue = {
  locale: Locale;
  t: Translator;
  setLocale: (locale: Locale) => void;
  isSwitching: boolean;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const router = useRouter();
  const [isSwitching, startTransition] = useTransition();

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      t: createTranslator(messages),
      isSwitching,
      setLocale: (next) => {
        if (next === locale) return;
        startTransition(async () => {
          await setLanguage(next);
          document.documentElement.lang = next;
          router.refresh();
        });
      },
    }),
    [locale, messages, isSwitching, router],
  );

  return <LanguageContext value={value}>{children}</LanguageContext>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside <LanguageProvider>");
  return ctx;
}

/** Shorthand for components that only need text. */
export function useT() {
  return useLanguage().t;
}
