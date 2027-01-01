import type { ErrorEvent, EventHint, Log } from "@sentry/nextjs";

/**
 * Error reports must never carry members' personal details. Before an event
 * leaves the browser or server we blank out email addresses, phone numbers
 * and one-time links, drop cookies and headers, and keep only the user's id.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_LIKE = /\+?\d[\d\s().-]{7,}\d/g;
const SECRET_PARAMS = /([?&](?:token_hash|token|code|access_token|refresh_token|ref|next)=)[^&#\s]*/gi;

export function scrubText(value: string): string {
  return value
    .replace(SECRET_PARAMS, "$1[removed]")
    .replace(EMAIL, "[email]")
    .replace(PHONE_LIKE, (m) => {
      // Keep dates and times; a phone number has 9 to 15 digits.
      if (/^\d{4}-\d{2}-\d{2}/.test(m) || /^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(m)) return m;
      const digits = m.replace(/\D/g, "").length;
      return digits >= 9 && digits <= 15 ? "[phone]" : m;
    });
}

function scrubDeep(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[…]";
  if (typeof value === "string") return scrubText(value);
  if (Array.isArray(value)) return value.map((v) => scrubDeep(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = /password|secret|token|authorization|cookie|phone|email|iban|account|sort_code|document_number/i.test(k) ? "[removed]" : scrubDeep(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function scrubEvent(event: ErrorEvent, _hint?: EventHint): ErrorEvent | null {
  if (event.user) event.user = event.user.id ? { id: String(event.user.id) } : undefined;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    if (event.request.url) event.request.url = scrubText(event.request.url);
    if (typeof event.request.query_string === "string") event.request.query_string = scrubText(event.request.query_string);
    else delete event.request.query_string;
  }
  if (event.message) event.message = scrubText(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((b) => ({
      ...b,
      message: b.message ? scrubText(b.message) : b.message,
      data: b.data ? (scrubDeep(b.data) as typeof b.data) : b.data,
    }));
  }
  if (event.extra) event.extra = scrubDeep(event.extra) as typeof event.extra;
  if (event.contexts) event.contexts = scrubDeep(event.contexts) as typeof event.contexts;
  return event;
}

/** Server error logs (console.error) go to Sentry with the same clean-up. */
export function scrubLog(log: Log): Log | null {
  return { ...log, message: typeof log.message === "string" ? scrubText(log.message) : log.message, attributes: log.attributes ? (scrubDeep(log.attributes) as Log["attributes"]) : log.attributes };
}

/** The path browser reports travel through, on zareguzo.site itself, so ad blockers don't drop them. */
export const TUNNEL_PATH = "/monitoring";

/** Shared settings for browser, server and edge. Reporting is off until a DSN is set. */
export function sentryOptions() {
  return {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
    sendDefaultPii: false,
    // Errors only: no performance tracing or session replay, to keep the site light.
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  };
}
