import * as Sentry from "@sentry/nextjs";
import { TUNNEL_PATH, scrubLog, sentryOptions } from "@/lib/monitoring/scrub";

Sentry.init({
  ...sentryOptions(),
  integrations: [
    // Forwards browser reports that arrive at zareguzo.site/monitoring.
    Sentry.serveTunnelIntegration({ path: TUNNEL_PATH }),
    // Server-side console.error lines, cleaned of personal details.
    Sentry.consoleLoggingIntegration({ levels: ["error"] }),
  ],
  beforeSendLog: scrubLog,
  _experiments: { agentSetupComplete: true },
});
