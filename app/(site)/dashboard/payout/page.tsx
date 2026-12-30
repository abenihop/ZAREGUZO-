import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { PayoutForm } from "@/components/payout/PayoutForm";
import type { CurrencyCode, PayoutDetailsRow } from "@/types/database";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Payout details", robots: { index: false } }, "meta.titles.payout");

const COUNTRY_CURRENCY: Record<string, CurrencyCode> = {
  "United Kingdom": "GBP", "United States": "USD", Canada: "CAD", Germany: "EUR", Italy: "EUR", Sweden: "SEK", Poland: "PLN",
  "United Arab Emirates": "AED", "Saudi Arabia": "SAR", "South Africa": "ZAR", China: "CNY", Thailand: "THB", Ethiopia: "ETB",
};

export default async function PayoutPage() {
  const user = await requireUser("/dashboard/payout");
  const { t } = await getTranslations();
  const supabase = await createClient();
  const { data } = await supabase.from("payout_details").select("*").eq("user_id", user.id).maybeSingle();
  const current = (data as PayoutDetailsRow | null) ?? null;

  return (
    <section className="container-page max-w-3xl py-12 lg:py-16">
      <PageTrail back={"/dashboard"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("payout.title") }]} />
      <h1 className="h1-page mt-2">{t("payout.title")}</h1>
      <p className="mt-2 text-ink-muted">{t("payout.subtitle")}</p>
      {current ? (
        <p className="mt-6 rounded-lg border border-success/30 bg-success-bg px-4 py-3 text-sm font-medium text-success">
          {t("payout.current", { method: t(`match.payment.methods.${current.method}`), currency: current.currency })}
        </p>
      ) : (
        <p className="mt-6 rounded-lg border border-warning/40 bg-warning-bg px-4 py-3 text-sm font-medium text-warning">{t("payout.missing")}</p>
      )}
      <div className="card p-4 sm:p-6 mt-6">
        <PayoutForm current={current} defaultCurrency={COUNTRY_CURRENCY[user.profile.country ?? ""] ?? "GBP"} />
      </div>
    </section>
  );
}
