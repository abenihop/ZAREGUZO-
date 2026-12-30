import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getTranslations } from "@/lib/i18n/server";
import { ItemForm } from "@/components/post/ItemForm";
import type { ItemRow } from "@/types/database";
import { PageTrail } from "@/components/nav/PageTrail";

export const generateMetadata = localizedMetadata({ title: "Edit your item", robots: { index: false } }, "meta.titles.editItem");

export default async function EditItemPage({ params }: PageProps<"/dashboard/items/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/items/${id}/edit`);
  const { t } = await getTranslations();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("items").select("*").eq("id", id).eq("sender_id", user.id).maybeSingle();
  if (!data) notFound();
  const item = data as ItemRow;

  return (
    <section className="container-page py-12 lg:py-16">
      <div className="mx-auto max-w-2xl">
        <PageTrail back={"/dashboard#items"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("crumbs.items"), href: "/dashboard#items" }, { label: t("crumbs.editItem") }]} />
        <h1 className="h1-page mt-2">{t("editPost.editItemTitle")}</h1>
        <p className="mt-2 text-ink-muted">{t("editPost.editItemSubtitle")}</p>
        <div className="mt-8 rounded-card border border-line bg-white p-5 sm:p-8">
          {item.status === "open" ? (
            <ItemForm userId={user.id} defaults={{}} existing={item} />
          ) : (
            <p className="rounded-lg border border-info/30 bg-info-bg px-4 py-3 text-info">{t("editPost.notEditable")}</p>
          )}
        </div>
      </div>
    </section>
  );
}
