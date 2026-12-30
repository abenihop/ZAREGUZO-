import { localizedMetadata } from "@/lib/i18n/metadata";
import { IconBox } from "@/components/ui/IconBox";
import type { Metadata } from "next";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getTranslations } from "@/lib/i18n/server";
import { formatDate, todayIso } from "@/lib/format";
import { RouteAlertForm } from "@/components/alerts/RouteAlertForm";
import { AlertActions } from "@/components/alerts/AlertActions";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Route alerts", robots: { index: false } }, "meta.titles.alerts");

const str = (v: string | string[] | undefined, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export default async function AlertsPage({ searchParams }: PageProps<"/dashboard/alerts">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/alerts");
  const sp = await searchParams;
  const { t, locale } = await getTranslations();
  const supabase = await createClient();
  const { data: alerts } = await supabase.from("route_alerts").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
  const today = todayIso();
  const iso = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) && s >= today ? s : "");
  const kg = ["0.5", "5", "10", "23"].includes(str(sp.kg)) ? str(sp.kg) : "";
  const initial = { from: str(sp.from), to: str(sp.to) || "Addis Ababa", dateFrom: iso(str(sp.date)), dateTo: "", kg };

  return (
    <div className="container-page max-w-3xl py-12 lg:py-16">
      <PageTrail back={"/dashboard"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("alerts.title") }]} />
      <h1 className="h1-page mt-2 flex items-center gap-3">
        <IconBox icon={BellRing} size="lg" /> {t("alerts.title")}
      </h1>
      <p className="mt-2 text-lg text-ink-muted">{t("alerts.subtitle")}</p>

      <section className="mt-8">
        <h2 className="h3-card mb-3">{t("alerts.newTitle")}</h2>
        <RouteAlertForm initial={initial} today={today} />
      </section>

      <section className="mt-10">
        <h2 className="h3-card">{t("alerts.yourAlerts")}</h2>
        {(alerts ?? []).length === 0 ? (
          <p className="mt-3 rounded-card border border-dashed border-line bg-surface p-6 text-center text-ink-muted">{t("alerts.none")}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {(alerts ?? []).map((a) => {
              const expired = Boolean(a.date_to && a.date_to < today);
              const dates = a.date_to
                ? t("alerts.between", { from: formatDate(a.date_from, locale, false), to: formatDate(a.date_to, locale, false) })
                : t("alerts.fromDate", { from: formatDate(a.date_from < today ? today : a.date_from, locale, false) });
              const searchHref = `/live-journeys?${new URLSearchParams({ from: a.departure_city, to: a.destination_city, ...(a.min_kg ? { kg: String(a.min_kg) } : {}) })}`;
              return (
                <li key={a.id} className="card p-4 sm:p-6 bg-white">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-lg font-extrabold">{a.departure_city} → {a.destination_city}</p>
                    <span className={expired ? "badge-danger" : a.active ? "badge-success" : "badge-warning"}>
                      {expired ? t("alerts.status.expired") : a.active ? t("alerts.status.active") : t("alerts.status.paused")}
                    </span>
                  </div>
                  <p className="mt-1 text-ink-muted">
                    {dates}
                    {a.min_kg ? ` · ${t("alerts.minKg", { kg: String(a.min_kg) })}` : ""}
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">{t("alerts.sent", { n: String(a.notified_count) })}</p>
                  <Link href={searchHref} className="btn-ghost text-sm">{t("alerts.seeNow")} →</Link>
                  <AlertActions id={a.id} active={a.active} expired={expired} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
