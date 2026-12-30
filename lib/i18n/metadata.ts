import type { Metadata } from "next";
import { getTranslations } from "./server";
import type { MessageKey } from "./translate";

/**
 * Page metadata whose browser-tab title follows the visitor's language.
 * English keeps the title exactly as written (it's what search engines show);
 * Amharic visitors get the translated title from am.json.
 */
export function localizedMetadata(base: Metadata, titleKey: MessageKey) {
  return async (): Promise<Metadata> => {
    const { t, locale } = await getTranslations();
    if (locale !== "am") return base;
    const absolute = typeof base.title === "object" && base.title !== null && "absolute" in base.title;
    return { ...base, title: absolute ? { absolute: t(titleKey) } : t(titleKey) };
  };
}
