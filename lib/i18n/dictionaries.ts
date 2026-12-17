import en from "./messages/en.json";
import amJson from "./messages/am.json";
import type { Locale } from "./config";

export type Messages = typeof en;

// Type-checks that am.json has exactly the same keys as en.json.
const am: Messages = amJson;

const dictionaries: Record<Locale, Messages> = { en, am };

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale];
}
