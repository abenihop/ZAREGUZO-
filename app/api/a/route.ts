import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { LOCALE_COOKIE } from "@/lib/i18n/config";

/**
 * Cookieless page-view counter. Stores the page path (ids removed), the
 * referring website, device type, country (from the hosting network) and
 * site language. The visitor is a hash of a daily server secret, the IP and
 * the browser, so it changes every day and the IP is never stored.
 */
export const dynamic = "force-dynamic";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch/i;
const SKIP = /^\/(admin|hub|api|auth)(\/|$)/;

function cleanPath(raw: unknown) {
  if (typeof raw !== "string" || !raw.startsWith("/")) return null;
  const path = raw.split(/[?#]/)[0]
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id")
    .replace(/^\/track\/[^/]+/, "/track/:token")
    .replace(/\/+$/, "") || "/";
  return path.length <= 200 && !SKIP.test(path) ? path : null;
}

function device(ua: string) {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|android/i.test(ua)) return "mobile";
  return "desktop";
}

export async function POST(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 });
  let body: { p?: unknown; r?: unknown } = {};
  try {
    body = JSON.parse(await request.text());
  } catch {
    return new NextResponse(null, { status: 204 });
  }
  const path = cleanPath(body.p);
  if (!path) return new NextResponse(null, { status: 204 });

  const ownHost = request.nextUrl.host.replace(/^www\./, "");
  let referrer: string | null = null;
  if (typeof body.r === "string" && body.r) {
    try {
      const h = new URL(body.r).hostname.replace(/^www\./, "");
      referrer = h && h !== ownHost ? h.slice(0, 200) : null;
    } catch {
      referrer = null;
    }
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || request.headers.get("x-real-ip") || "";
  const day = new Date().toISOString().slice(0, 10);
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const visitor = createHash("sha256").update(`${secret}|${day}|${ip}|${ua}`).digest("hex").slice(0, 32);
  const country = (request.headers.get("x-vercel-ip-country") ?? "").slice(0, 2).toUpperCase() || null;
  const lang = request.cookies.get(LOCALE_COOKIE)?.value === "am" ? "am" : "en";

  try {
    await createAdminClient()
      .from("analytics_events")
      .insert({ kind: "pageview", name: path, referrer_host: referrer, visitor, device: device(ua), country, locale: lang });
  } catch {
    // never fail the visitor's page
  }
  return new NextResponse(null, { status: 204 });
}
