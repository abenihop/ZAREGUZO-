import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : undefined;

// Where error reports go (Sentry, EU region). Not a secret: it only lets the
// site send reports. Used on the live site only, unless the env var overrides it.
const SENTRY_DSN_LIVE = "https://3b31722566738b4d395f48982abf15e4@o4512699554004992.ingest.de.sentry.io/4512699598176336";
const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN ?? (process.env.VERCEL_ENV === "production" ? SENTRY_DSN_LIVE : "");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SENTRY_DSN: sentryDsn },
  // Most pages read the session or language cookie, so we render per request
  // rather than opting into Cache Components for now.
  poweredByHeader: false,
  // Share images (next/og) read these fonts at request time.
  outputFileTracingIncludes: { "/**": ["./assets/fonts/*.woff"] },
  // Basic security headers for every page. (Vercel adds HSTS on its domains.)
  async headers() {
    return [
      {
        // The service worker must always be fresh so fixes reach installed apps.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/**" }]
      : [],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Error monitoring. Readable stack traces need SENTRY_AUTH_TOKEN, SENTRY_ORG
// and SENTRY_PROJECT at build time; without them the build still works.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN, deleteSourcemapsAfterUpload: true },
  bundleSizeOptimizations: { excludeDebugStatements: true, excludeTracing: true },
});
