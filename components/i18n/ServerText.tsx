"use client";

import { useT } from "@/components/i18n/LanguageProvider";
import { localizeError } from "@/lib/i18n/server-errors";

/** Shows a message from the server in the visitor's language when we have a translation for it. */
export function ServerText({ text }: { text: string }) {
  const t = useT();
  return <>{localizeError(t, text)}</>;
}
