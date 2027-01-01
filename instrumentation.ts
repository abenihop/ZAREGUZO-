import * as Sentry from "@sentry/nextjs";

// Error monitoring (Sentry). It stays silent until NEXT_PUBLIC_SENTRY_DSN is set.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config");
}

// Reports errors thrown while rendering pages, in server actions and in API routes.
export const onRequestError = Sentry.captureRequestError;
