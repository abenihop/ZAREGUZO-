import type { MetadataRoute } from "next";

/** Lets phones install Zareguzo to the home screen (opens full screen, like an app). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Zareguzo",
    short_name: "Zareguzo",
    description: "Send parcels to Ethiopia with ID-verified travellers. Payment held in escrow.",
    start_url: "/dashboard?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#2563EB",
    lang: "en-GB",
    categories: ["travel", "shopping", "business"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Send an item", url: "/post/item", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "Live Journeys", url: "/live-journeys", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "Dashboard", url: "/dashboard", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
