import { signOutToLogin } from "@/lib/auth/actions";
import { getTranslations } from "@/lib/i18n/server";

/** Shown on the posting pages to admin and hub staff accounts, which can't post for anyone. */
export async function StaffNotice({ next }: { next: string }) {
  const { t } = await getTranslations();
  return (
    <div className="space-y-4 rounded-card border border-info/30 bg-info-bg p-5">
      <h2 className="text-lg font-bold">{t("post.staff.title")}</h2>
      <p className="text-ink-muted">{t("post.staff.body")}</p>
      <form action={signOutToLogin.bind(null, next)}>
        <button type="submit" className="btn-primary w-full sm:w-auto">
          {t("post.staff.button")}
        </button>
      </form>
    </div>
  );
}
