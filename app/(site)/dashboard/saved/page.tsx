import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { SavedLists } from "@/components/follow/SavedLists";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Saved recipients and travellers", robots: { index: false } }, "meta.titles.saved");

export default async function SavedPage() {
  await requireUser("/dashboard/saved");
  const { t } = await getTranslations();
  const supabase = await createClient();
  const [{ data: recipients }, { data: follows }] = await Promise.all([
    supabase.from("saved_recipients").select("id, full_name, phone, email").order("last_used_at", { ascending: false }),
    supabase.from("traveller_follows").select("traveller_id").order("created_at", { ascending: false }),
  ]);
  const ids = (follows ?? []).map((f) => f.traveller_id);
  const { data: profiles } = ids.length ? await supabase.from("public_profiles").select("id, display_name").in("id", ids) : { data: [] };
  const name = new Map((profiles ?? []).map((p) => [p.id as string, p.display_name as string]));
  const followed = ids.filter((id) => name.has(id)).map((id) => ({ id, name: name.get(id)! }));

  return (
    <section className="container-page py-12 lg:py-16">
      <PageTrail back={"/dashboard"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("saved.title") }]} />
      <h1 className="h1-page mt-2">{t("saved.title")}</h1>
      <p className="mt-2 max-w-2xl text-ink-muted">{t("saved.intro")}</p>
      <div className="mt-6">
        <SavedLists recipients={recipients ?? []} followed={followed} />
      </div>
    </section>
  );
}
