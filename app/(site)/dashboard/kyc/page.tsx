import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { isMember } from "@/lib/auth/member";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { kycTypesFor } from "@/lib/kyc/types";
import { KycForm } from "@/components/kyc/KycForm";
import { TravelChecks } from "@/components/kyc/TravelChecks";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Verify your ID", robots: { index: false } }, "meta.titles.kyc");

const TONE = { not_submitted: "badge-warning", pending: "badge-info", approved: "badge-success", rejected: "badge-danger" } as const;

export default async function KycPage() {
  const user = await requireUser("/dashboard/kyc");
  const { t, locale } = await getTranslations();
  const p = user.profile;
  const supabase = await createClient();
  const { data: docs } = await supabase
    .from("kyc_documents")
    .select("id, document_type, uploaded_at, reviewed_at")
    .eq("user_id", p.id)
    .order("uploaded_at", { ascending: false })
    .limit(10);
  const canUpload = p.kyc_status === "not_submitted" || p.kyc_status === "rejected";

  return (
    <section className="container-page max-w-3xl py-12 lg:py-16">
      <PageTrail back={"/dashboard"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("kycPage.title") }]} />
      <h1 className="h1-page mt-2">{t("kycPage.title")}</h1>
      <p className="mt-2 text-ink-muted">{t("kycPage.subtitle")}</p>

      <div className="card p-4 sm:p-6 mt-6 flex flex-wrap items-center gap-3">
        <span className={TONE[p.kyc_status]}>{t(`kycPage.status.${p.kyc_status}`)}</span>
        <p className="min-w-0 flex-1 text-sm">
          {t(`dashboard.kyc.${p.kyc_status}`, { reason: p.kyc_rejection_reason ?? "" })}
        </p>
      </div>

      {canUpload && (
        <div className="card p-4 sm:p-6 mt-8 bg-white">
          <h2 className="h3-card">{p.kyc_status === "rejected" ? t("kycPage.uploadAgain") : t("kycPage.upload")}</h2>
          <div className="mt-4">
            <KycForm userId={p.id} types={kycTypesFor(p.country)} />
          </div>
        </div>
      )}

      {isMember(p) && (
        <div className="card p-4 sm:p-6 mt-8 bg-white" id="travel">
          <h2 className="h3-card">{t("post.trip.docsTitle")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("post.trip.docsHint")}</p>
          <div className="mt-4">
            <TravelChecks visa={p.visa_status_confirmed} routeDocument={p.route_document_valid_confirmed} />
          </div>
        </div>
      )}

      {docs && docs.length > 0 && (
        <div className="mt-8">
          <h2 className="h3-card">{t("kycPage.history")}</h2>
          <ul className="mt-3 space-y-2">
            {docs.map((d) => (
              <li key={d.id} className="card p-4 sm:p-6 text-sm">
                <p className="font-bold">{t(`kycPage.types.${d.document_type}`)}</p>
                <p className="mt-1 text-ink-muted">{t("kycPage.uploadedOn", { date: formatDate(d.uploaded_at.slice(0, 10), locale, false) })}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
