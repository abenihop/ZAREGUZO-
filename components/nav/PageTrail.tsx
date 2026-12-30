import { Breadcrumbs, type Crumb } from "./Breadcrumbs";
import { BackButton } from "./BackButton";
import { getTranslations } from "@/lib/i18n/server";

/** Top of every inner dashboard page: "← Back" then "Dashboard › Bookings › ZG-1234". */
export async function PageTrail({ back, crumbs, className = "" }: { back: string; crumbs: Crumb[]; className?: string }) {
  const { t } = await getTranslations();
  return (
    <div className={`flex min-w-0 items-center gap-3 print:hidden ${className}`}>
      <BackButton fallback={back} label={t("crumbs.back")} />
      <Breadcrumbs items={crumbs} label={t("crumbs.label")} />
    </div>
  );
}
