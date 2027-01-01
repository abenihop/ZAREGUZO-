import * as Sentry from "@sentry/nextjs";
import { scrubLog, sentryOptions } from "@/lib/monitoring/scrub";

Sentry.init({
  ...sentryOptions(),
  integrations: [Sentry.consoleLoggingIntegration({ levels: ["error"] })],
  beforeSendLog: scrubLog,
});
