import * as Sentry from "@sentry/nextjs";
import { TUNNEL_PATH, sentryOptions } from "@/lib/monitoring/scrub";

// Browser error monitoring. Sets no cookies; silent until NEXT_PUBLIC_SENTRY_DSN is set.
Sentry.init({
  ...sentryOptions(),
  // Reports go to zareguzo.site/monitoring first, so ad blockers don't drop them.
  tunnel: { path: TUNNEL_PATH },
  // No per-visit "session" pings: errors only, nothing sent while the site works.
  integrations: (defaults) => defaults.filter((i) => i.name !== "BrowserSession"),
  // Noise from browser extensions, old phones and dropped connections, not from Zareguzo.
  ignoreErrors: [
    "ResizeObserver loop limit exceeded",
    "ResizeObserver loop completed with undelivered notifications",
    "Non-Error promise rejection captured",
    /^Load failed$/,
    /Failed to fetch/,
    /NetworkError when attempting to fetch resource/,
    /ChunkLoadError/,
  ],
  denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-(web-)?extension:\/\//],
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
