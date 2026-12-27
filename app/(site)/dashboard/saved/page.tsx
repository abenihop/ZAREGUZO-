import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { SavedLists } from "@/components/follow/SavedLists";

export const metadata: Metadata = { title: "Saved recipients and travellers", robots: { index: false } };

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
    <section className="container-page py-8 lg:py-12">
      <Link href="/dashboard" className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">← {t("saved.back")}</Link>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{t("saved.title")}</h1>
      <p className="mt-2 max-w-2xl text-ink-muted">{t("saved.intro")}</p>
      <div className="mt-6">
        <SavedLists recipients={recipients ?? []} followed={followed} />
      </div>
    </section>
  );
}
