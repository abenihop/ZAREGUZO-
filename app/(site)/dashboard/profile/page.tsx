import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/account/ProfileForm";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Edit profile", robots: { index: false } }, "meta.titles.profile");

export default async function ProfilePage() {
  const user = await requireUser("/dashboard/profile");
  const { t } = await getTranslations();
  const { data: me } = await (await createClient()).from("users").select("full_name, email, phone, country, preferred_language, avatar_url, kyc_status").eq("id", user.id).single();
  const home = ["admin", "hub_staff"].includes(user.profile.role) ? (user.profile.role === "admin" ? "/admin" : "/hub") : "/dashboard";

  return (
    <section className="container-page py-12 lg:py-16">
      <div className="mx-auto max-w-2xl">
        <PageTrail back={home} crumbs={[{ label: t("crumbs.dashboard"), href: home }, { label: t("profile.title") }]} />
        <h1 className="h1-page mt-2">{t("profile.title")}</h1>
        <p className="mt-2 text-ink-muted">{t("profile.subtitle")}</p>
        <div className="mt-6 rounded-card border border-line bg-surface p-5 sm:p-8">
          <ProfileForm
            userId={user.id}
            email={me?.email ?? user.profile.email}
            kycApproved={me?.kyc_status === "approved"}
            initial={{
              fullName: me?.full_name ?? "",
              phone: me?.phone ?? "",
              country: me?.country ?? "",
              language: me?.preferred_language === "am" ? "am" : "en",
              avatarUrl: me?.avatar_url ?? "",
            }}
          />
        </div>
      </div>
    </section>
  );
}
