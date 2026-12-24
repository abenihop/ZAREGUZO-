import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Blog" };

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

export default async function AdminBlogPage() {
  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("blog_posts")
    .select("id, slug, title_en, title_am, status, published_at, updated_at")
    .order("updated_at", { ascending: false });

  return (
    <>
      <PageTitle title="Blog" hint="Write articles in English, and optionally Amharic. Drafts are only visible to admins.">
        <Link href="/admin/blog/new" className="btn-primary w-full sm:w-auto">New article</Link>
      </PageTitle>
      {!posts?.length ? (
        <p className="mt-6 text-ink-muted">No articles yet. Until the first one is published, the blog shows “Coming soon”.</p>
      ) : (
        <table className="rtable mt-6">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">Status</th>
              <th scope="col">Amharic</th>
              <th scope="col">Published</th>
              <th scope="col">Last edited</th>
            </tr>
          </thead>
          <tbody>
            {posts.map((p) => (
              <tr key={p.id}>
                <td data-label="Title">
                  <Link href={`/admin/blog/${p.id}`} className="inline-flex min-h-11 items-center font-semibold text-brand-600">
                    {p.title_en}
                  </Link>
                </td>
                <td data-label="Status">
                  <span className={`${p.status === "published" ? "badge-success" : "badge-warning"}`}>{p.status === "published" ? "Published" : "Draft"}</span>
                </td>
                <td data-label="Amharic">{p.title_am ? "Yes" : "—"}</td>
                <td data-label="Published">{fmt(p.published_at)}</td>
                <td data-label="Last edited">{fmt(p.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
