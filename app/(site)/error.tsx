"use client";

import * as Sentry from "@sentry/nextjs";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { IconBox } from "@/components/ui/IconBox";
import { useT } from "@/components/i18n/LanguageProvider";

/** Shown when a page breaks. The error goes to Sentry; the visitor gets a calm way forward. */
export default function SiteError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <section className="container-page py-20 text-center sm:py-28" data-testid="error-page">
      <IconBox icon={TriangleAlert} size="xl" tone="blue" className="mx-auto" />
      <h1 className="h1-page mt-4">{t("errorPage.title")}</h1>
      <p className="mx-auto mt-3 max-w-xl text-ink-muted">{t("errorPage.body")}</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <button type="button" onClick={() => retry()} className="btn-primary">
          {t("errorPage.retry")}
        </button>
        <Link href="/" className="btn-secondary">
          {t("errorPage.home")}
        </Link>
        <Link href="/help" className="btn-ghost">
          {t("errorPage.help")}
        </Link>
      </div>
      {digest && (
        <p className="mt-6 text-xs text-ink-muted">
          {t("errorPage.ref")}: <code>{digest}</code>
        </p>
      )}
    </section>
  );
}
