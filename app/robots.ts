import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/dashboard", "/hub", "/api", "/auth", "/post", "/reset-password"] },
    sitemap: `${publicEnv.appUrl()}/sitemap.xml`,
  };
}
