import type { Metadata } from "next";

/** The default share preview: airplane and luggage at sunset, 1200×630. */
export const SHARE_TITLE = "Zareguzo — Send it with today's journey.";
export const SHARE_DESCRIPTION =
  "Peer-to-peer parcel delivery to and from Addis Ababa from the UK, US, Canada, Europe, the Gulf and Asia. Connect with ID-verified travellers already flying your route. Payment protected by escrow.";
export const SHARE_IMAGE = {
  url: "/images/og-share.jpg", // made absolute (https://www.zareguzo.site/…) by metadataBase
  width: 1200,
  height: 630,
  alt: "Zareguzo — Send parcels home to Ethiopia with a verified traveller",
  type: "image/jpeg",
};

const BASE_OG = { type: "website" as const, siteName: "Zareguzo", locale: "en_GB", alternateLocale: ["am_ET"] };

/**
 * Adds a page's own Open Graph and X/Twitter preview to its metadata: title
 * "<page> — Zareguzo", its description and URL, and the default share image
 * unless `image` is given. Pass `image: null` when an opengraph-image file
 * in the route makes the picture.
 */
export function withShare(
  path: string,
  meta: Metadata,
  opts: { image?: { url: string; width?: number; height?: number; alt?: string } | null; card?: "summary" | "summary_large_image"; type?: "website" | "article" } = {},
): Metadata {
  const pageTitle = typeof meta.title === "string" ? meta.title : null;
  const title = pageTitle ? `${pageTitle} — Zareguzo` : SHARE_TITLE;
  const description = typeof meta.description === "string" ? meta.description : SHARE_DESCRIPTION;
  const image = opts.image === undefined ? SHARE_IMAGE : opts.image;
  return {
    ...meta,
    alternates: meta.alternates ?? { canonical: path },
    openGraph: { ...BASE_OG, type: opts.type ?? "website", title, description, url: path, ...(image ? { images: [image] } : {}) },
    twitter: { card: opts.card ?? "summary_large_image", title, description, ...(image ? { images: [image.url] } : {}) },
  };
}
