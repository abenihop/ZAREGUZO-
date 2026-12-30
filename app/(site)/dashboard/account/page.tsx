import { localizedMetadata } from "@/lib/i18n/metadata";
import { IconBox } from "@/components/ui/IconBox";
import type { Metadata } from "next";
import Link from "next/link";
import { Download, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getTranslations } from "@/lib/i18n/server";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Account and privacy", robots: { index: false } }, "meta.titles.account");

export default async function AccountPage() {
  const user = await requireUser("/dashboard/account");
  const { t } = await getTranslations();
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_account_deletion_blockers");
  const b = (data ?? {}) as { staff?: boolean; active_bookings?: number; open_disputes?: number };
  const active = Number(b.active_bookings ?? 0) + Number(b.open_disputes ?? 0);

  return (
    <div className="container-page max-w-3xl py-12 lg:py-16">
      <PageTrail back={"/dashboard"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("account.title") }]} />
      <h1 className="h1-page mt-2 flex items-center gap-3">
        <IconBox icon={ShieldCheck} size="lg" /> {t("account.title")}
      </h1>
      <p className="mt-2 text-lg text-ink-muted">{t("account.subtitle")}</p>

      <section className="card p-4 sm:p-6 mt-8 bg-white">
        <h2 className="h3-card">{t("account.export.title")}</h2>
        <p className="mt-2 text-ink-muted">{t("account.export.body")}</p>
        <a href="/api/account/export" download className="btn-primary mt-4 w-full sm:w-auto">
          <Download aria-hidden className="h-5 w-5" /> {t("account.export.button")}
        </a>
      </section>

      <section className="card p-4 sm:p-6 mt-6 bg-white">
        <h2 className="h3-card">{t("account.delete.title")}</h2>
        <p className="mt-2 text-ink-muted">{t("account.delete.body")}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-ink-muted">
          <li>{t("account.delete.removed")}</li>
          <li>{t("account.delete.kept")}</li>
        </ul>
        <div className="mt-4">
          {b.staff ? (
            <p className="rounded-lg bg-warning-bg px-3 py-2 font-medium text-warning">{t("account.delete.errors.staff")}</p>
          ) : active > 0 ? (
            <p className="rounded-lg bg-warning-bg px-3 py-2 font-medium text-warning">
              {t("account.delete.blocked", { n: String(active) })}{" "}
              <Link href="/dashboard" className="underline">{t("account.delete.seeBookings")}</Link>
            </p>
          ) : null}
          <DeleteAccount email={user.profile.email} blocked={Boolean(b.staff) || active > 0} />
        </div>
      </section>
    </div>
  );
}
