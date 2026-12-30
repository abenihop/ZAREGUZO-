import { ogCard, OG_SIZE, photoDataUrl } from "@/lib/og/card";
import { getPublishedPost } from "@/lib/blog/data";

export const alt = "Zareguzo blog article";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = await getPublishedPost((await params).slug, "en");
  const date = post?.publishedAt
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(post.publishedAt))
    : "";
  return ogCard({
    eyebrow: date ? `Zareguzo blog · ${date}` : "Zareguzo blog",
    title: post?.title ?? "Zareguzo blog",
    // The article's cover photo when it has one (a public https URL), else the airplane photo.
    photo: await photoDataUrl(post?.coverUrl),
    subtitle: post?.excerpt ? (post.excerpt.length > 140 ? `${post.excerpt.slice(0, 137)}…` : post.excerpt) : "Guides for sending parcels to Ethiopia.",
  });
}
