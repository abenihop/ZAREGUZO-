import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { ROUTES, routeHref } from "@/lib/routes-data";
import { HELP_ARTICLES } from "@/lib/help/articles";

const PAGES = [
  "/", "/how-it-works", "/live-journeys", "/routes", "/pricing", "/about", "/trust-safety", "/business", "/help", "/hubs", "/blog",
  "/terms", "/privacy", "/cookies", "/carrier-agreement", "/equality-diversity",
];

/** Rebuilt at most hourly, and straight away when an article is saved. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.appUrl();
  let posts: { slug: string; updated_at: string }[] = [];
  try {
    const { data } = await createAdminClient()
      .from("blog_posts")
      .select("slug, updated_at")
      .eq("status", "published")
      .lte("published_at", new Date().toISOString());
    posts = data ?? [];
  } catch {
    // sitemap still works without the blog
  }
  return [
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.updated_at, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...PAGES.map((p) => ({ url: `${base}${p === "/" ? "" : p}`, changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.7 })),
    ...ROUTES.map((r) => ({ url: `${base}${routeHref(r)}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...HELP_ARTICLES.map((a) => ({ url: `${base}/help/${a.slug}`, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
