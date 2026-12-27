import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv, publicEnv } from "@/lib/env";
import type { EmailTemplate } from "./types";

/** Optional emails and the user setting that turns each kind off. */
export const EMAIL_CATEGORIES = {
  route_alerts: "email_route_alerts",
  chat_reminders: "email_chat_reminders",
  news: "email_news",
} as const;
export type EmailCategory = keyof typeof EMAIL_CATEGORIES;

const OPTIONAL: Partial<Record<EmailTemplate, EmailCategory>> = {
  route_alert: "route_alerts",
  followed_trip: "route_alerts",
  chat_unread: "chat_reminders",
};

export function categoryOf(template: EmailTemplate): EmailCategory | null {
  return OPTIONAL[template] ?? null;
}

export function isCategory(v: unknown): v is EmailCategory {
  return typeof v === "string" && v in EMAIL_CATEGORIES;
}

function sign(userId: string, category: EmailCategory) {
  return createHmac("sha256", serverEnv.serviceRoleKey()).update(`unsubscribe:${userId}:${category}`).digest("base64url").slice(0, 32);
}

export function verifyUnsubscribe(userId: string, category: EmailCategory, sig: string) {
  const want = Buffer.from(sign(userId, category));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Link that turns one kind of email off without logging in. */
export function unsubscribeUrl(userId: string, category: EmailCategory, api = false) {
  const q = new URLSearchParams({ u: userId, c: category, s: sign(userId, category) });
  return `${publicEnv.appUrl()}${api ? "/api/unsubscribe" : "/unsubscribe"}?${q}`;
}

export const manageEmailsUrl = () => `${publicEnv.appUrl()}/dashboard/emails`;
