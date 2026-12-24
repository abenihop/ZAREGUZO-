import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/lib/i18n/config";
import type { BlogPostRow } from "@/types/database";

export type BlogPostView = {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverUrl: string | null;
  coverAlt: string;
  publishedAt: string;
  updatedAt: string;
  /** true when the reader chose Amharic but this article has no Amharic version */
  englishOnly: boolean;
};

const LIST_COLUMNS = "slug, title_en, title_am, excerpt_en, excerpt_am, cover_url, cover_alt, published_at, updated_at";

function view(p: Partial<BlogPostRow>, locale: Locale): BlogPostView {
  const am = locale === "am" && !!p.title_am && !!p.body_am;
  const amList = locale === "am" && !!p.title_am;
  return {
    slug: p.slug!,
    title: (am || amList ? p.title_am : p.title_en) ?? p.title_en ?? "",
    excerpt: ((am || amList) && p.excerpt_am ? p.excerpt_am : p.excerpt_en) ?? "",
    body: (am ? p.body_am : p.body_en) ?? "",
    coverUrl: p.cover_url ?? null,
    coverAlt: p.cover_alt ?? "",
    publishedAt: p.published_at ?? p.updated_at ?? "",
    updatedAt: p.updated_at ?? "",
    englishOnly: locale === "am" && !(p.body_am ? am : amList),
  };
}

/** Published articles, newest first (the database only returns published ones to visitors). */
export async function listPublishedPosts(locale: Locale, limit = 50): Promise<BlogPostView[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("blog_posts")
    .select(LIST_COLUMNS)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((p) => view(p as Partial<BlogPostRow>, locale));
}

export const getPublishedPost = cache(async (slug: string, locale: Locale): Promise<BlogPostView | null> => {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  return data ? view(data, locale) : null;
});

export function formatPostDate(iso: string, locale: Locale) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(locale === "am" ? "am-ET" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** Rough reading time in minutes. */
export function readingMinutes(body: string) {
  return Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200));
}
