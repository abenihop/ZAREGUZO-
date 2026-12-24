import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/admin/ui";
import { BlogForm } from "@/components/admin/BlogForm";

export const metadata: Metadata = { title: "Edit article" };

export default async function EditBlogPostPage({ params }: PageProps<"/admin/blog/[id]">) {
  const { id } = await params;
  let post = null;
  if (id !== "new") {
    if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
    const supabase = await createClient();
    const { data } = await supabase.from("blog_posts").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    post = data;
  }
  return (
    <>
      <Link href="/admin/blog" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">← All articles</Link>
      <PageTitle title={post ? "Edit article" : "New article"} />
      <BlogForm post={post ?? undefined} />
    </>
  );
}
