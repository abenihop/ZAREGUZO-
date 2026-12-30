import { localizedMetadata } from "@/lib/i18n/metadata";
import { CheckCircle2, MailX } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";

export const generateMetadata = localizedMetadata({ title: "Unsubscribe", robots: { index: false, follow: false }, referrer: "no-referrer" }, "meta.titles.unsubscribe");

const KINDS = ["route_alerts", "chat_reminders", "news"];

/** Asks before unsubscribing, so link scanners in mail apps can't do it by opening the link. */
export default async function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  const sp = await searchParams;
  const { t } = await getTranslations();
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const kind = (c: string) => (KINDS.includes(c) ? t(`emailSettings.kinds.${c}.title` as MessageKey) : "");
  const done = one(sp.done);
  const c = one(sp.c);
  const action = `/api/unsubscribe?${new URLSearchParams({ u: one(sp.u), c, s: one(sp.s) })}`;

  return (
    <section className="container-page max-w-xl py-16 text-center lg:py-24">
      {done ? (
        <>
          <IconBox icon={CheckCircle2} size="xl" tone="green" className="mx-auto" />
          <h1 className="h1-page mt-4">{t("emailSettings.unsub.doneTitle")}</h1>
          <p className="mt-3 text-lg text-ink-muted">{t("emailSettings.unsub.doneBody", { kind: kind(done) })}</p>
        </>
      ) : sp.error || !KINDS.includes(c) ? (
        <>
          <h1 className="h1-page">{t("emailSettings.unsub.errorTitle")}</h1>
          <p className="mt-3 text-lg text-ink-muted">{t("emailSettings.unsub.errorBody")}</p>
        </>
      ) : (
        <>
          <IconBox icon={MailX} size="xl" tone="blue" className="mx-auto" />
          <h1 className="h1-page mt-4">{t("emailSettings.unsub.title", { kind: kind(c) })}</h1>
          <p className="mt-3 text-lg text-ink-muted">{t("emailSettings.unsub.body")}</p>
          <form method="post" action={action} className="mt-8">
            <button type="submit" className="btn-primary w-full sm:w-auto">{t("emailSettings.unsub.button")}</button>
          </form>
        </>
      )}
      <Link href="/dashboard/emails" className="mt-6 inline-flex min-h-11 items-center font-semibold text-brand-600">{t("emailSettings.unsub.manage")} →</Link>
    </section>
  );
}
