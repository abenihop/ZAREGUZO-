import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";
import { ROUTES, routeHref } from "@/lib/routes-data";

const PAGES = [
  "/", "/how-it-works", "/live-journeys", "/routes", "/pricing", "/about", "/trust-safety", "/business", "/help", "/blog",
  "/terms", "/privacy", "/cookies", "/carrier-agreement", "/equality-diversity",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicEnv.appUrl();
  return [
    ...PAGES.map((p) => ({ url: `${base}${p === "/" ? "" : p}`, changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.7 })),
    ...ROUTES.map((r) => ({ url: `${base}${routeHref(r)}`, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
