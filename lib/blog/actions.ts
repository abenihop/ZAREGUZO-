"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getActiveUserWithRole } from "@/lib/auth/session";

export type BlogActionResult = { ok: true; id: string; slug: string } | { ok: false; error: string };

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));

const postSchema = z.object({
  id: z.uuid().optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Web address: lowercase letters, numbers and single dashes only")
    .max(100),
  titleEn: z.string().trim().min(3, "English title: at least 3 characters").max(140),
  titleAm: opt(140),
  excerptEn: z.string().trim().min(10, "English summary: at least 10 characters").max(300, "English summary: 300 characters maximum"),
  excerptAm: opt(300),
  bodyEn: z.string().trim().min(20, "English article: at least 20 characters").max(60000),
  bodyAm: opt(60000),
  coverUrl: opt(500).refine((v) => !v || /^https:\/\//.test(v), "Cover image must be an https:// address"),
  coverAlt: opt(200),
  publish: z.boolean(),
});

export async function saveBlogPost(input: z.input<typeof postSchema>): Promise<BlogActionResult> {
  const admin = await getActiveUserWithRole("admin");
  if (!admin) return { ok: false, error: "Only administrators can do this." };
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form" };
  const d = parsed.data;
  if (d.titleAm && !d.bodyAm) return { ok: false, error: "Add the Amharic article too, or clear the Amharic title." };

  const supabase = await createClient();
  let publishedAt: string | null = null;
  if (d.publish) {
    const { data: existing } = d.id
      ? await supabase.from("blog_posts").select("published_at").eq("id", d.id).maybeSingle()
      : { data: null };
    publishedAt = existing?.published_at ?? new Date().toISOString();
  }
  const row = {
    slug: d.slug,
    title_en: d.titleEn,
    title_am: d.titleAm,
    excerpt_en: d.excerptEn,
    excerpt_am: d.excerptAm,
    body_en: d.bodyEn,
    body_am: d.bodyAm,
    cover_url: d.coverUrl,
    cover_alt: d.coverAlt,
    status: d.publish ? ("published" as const) : ("draft" as const),
    published_at: publishedAt,
  };

  const { data, error } = d.id
    ? await supabase.from("blog_posts").update(row).eq("id", d.id).select("id, slug").single()
    : await supabase.from("blog_posts").insert({ ...row, author_id: admin.id }).select("id, slug").single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, error: "Another article already uses this web address. Choose a different one." };
    return { ok: false, error: error?.message ?? "Couldn't save the article." };
  }
  revalidatePath("/blog");
  revalidatePath(`/blog/${data.slug}`);
  revalidatePath("/admin/blog");
  revalidatePath("/sitemap.xml");
  return { ok: true, id: data.id, slug: data.slug };
}

export async function deleteBlogPost(id: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await getActiveUserWithRole("admin");
  if (!admin) return { ok: false, error: "Only administrators can do this." };
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Unknown article" };
  const supabase = await createClient();
  const { error } = await supabase.from("blog_posts").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/blog");
  revalidatePath("/admin/blog");
  revalidatePath("/sitemap.xml");
  return { ok: true };
}
