import { NextResponse, type NextRequest } from "next/server";
import { listPublishedPosts, readingMinutes } from "@/lib/blog/data";
import { formatDate, formatMoney } from "@/lib/format";
import { getTranslations } from "@/lib/i18n/server";
import { searchJourneys } from "@/lib/journeys";
import { ROUTES } from "@/lib/routes-data";
import type { SearchHit, SearchResults } from "@/lib/search/types";
import { cityName } from "@/components/journeys/JourneyCard";
import { CITIES } from "@/lib/site";
import { serverEnv } from "@/lib/env";
import { searchHelp } from "@/lib/help/articles";

// Help pages people look for by name.
const PAGES = [
  { href: "/how-it-works", key: "nav.howItWorks", words: "how it works steps post match handoff deliver" },
  { href: "/pricing", key: "nav.pricing", words: "pricing price cost fee per kg" },
  { href: "/trust-safety", key: "nav.trustSafety", words: "trust safety escrow verified id kyc" },
  { href: "/trust-safety#prohibited-items", key: "footer.prohibitedItems", words: "prohibited items banned allowed what can i send customs" },
  { href: "/help", key: "footer.helpContact", words: "help contact faq support question" },
  { href: "/hubs", key: "footer.hubs", words: "hub hubs addis collection drop-off" },
  { href: "/business", key: "nav.business", words: "business company b2b enquiry" },
] as const;

const norm = (s: string) => s.toLowerCase().normalize("NFKC").trim();

/** Light site search: routes, open trips, blog articles and help pages. GET /api/search?q=london */
export async function GET(req: NextRequest) {
  const q = norm(req.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  const empty: SearchResults = { routes: [], journeys: [], guides: [] };
  if (q.length < 2) return NextResponse.json(empty);
  const { t, locale } = await getTranslations();
  const has = (...xs: string[]) => xs.some((x) => norm(x).includes(q));

  // Cities whose English or Amharic name matches, used for the trip search too.
  const cities = CITIES.filter((c) => has(c.value, cityName(t, c.value))).map((c) => c.value);

  const routes: SearchHit[] = ROUTES.filter((r) => has(r.from, r.to, cityName(t, r.from), cityName(t, r.to)))
    .slice(0, 6)
    .map((r) => ({
      title: `${cityName(t, r.from)} → ${cityName(t, r.to)}`,
      subtitle: t("search.routeSub", { price: `${formatMoney(r.priceFrom.amount, r.priceFrom.currency, locale)}/${t("search.kg")}` }),
      href: `/routes/${r.slug}`,
    }));

  const terms = cities.length ? cities.slice(0, 3) : [q];
  const found = (await Promise.all(terms.flatMap((c) => [searchJourneys({ from: c, to: "" }, 5), searchJourneys({ from: "", to: c }, 5)]))).flat();
  const seen = new Set<string>();
  const journeys: SearchHit[] = found
    .filter((j) => !seen.has(j.id) && seen.add(j.id))
    .sort((a, b) => a.flight_date.localeCompare(b.flight_date))
    .slice(0, 5)
    .map((j) => ({
      title: `${cityName(t, j.departure_city)} → ${cityName(t, j.destination_city)}`,
      subtitle: `${j.traveller.display_name} · ${formatDate(j.flight_date, locale, false)} · ${formatMoney(j.price_per_kg, j.currency, locale)}/${t("search.kg")}`,
      href: `/live-journeys/${j.id}`,
    }));

  const posts = await listPublishedPosts(locale, 50).catch(() => []);
  // Help articles first: someone searching "refund" or "late" usually wants an answer, not a blog post.
  const help: SearchHit[] = searchHelp(q, locale, serverEnv.platformFeePercent(), 3).map((h) => ({ title: h.title, subtitle: t("search.helpSub"), href: `/help/${h.slug}` }));
  const guides: SearchHit[] = [
    ...help,
    ...posts
      .filter((p) => has(p.title, p.excerpt))
      .slice(0, 4)
      .map((p) => ({ title: p.title, subtitle: t("search.guideSub", { n: readingMinutes(p.body) }), href: `/blog/${p.slug}` })),
    ...PAGES.filter((p) => has(t(p.key), p.words)).map((p) => ({ title: t(p.key), subtitle: t("search.pageSub"), href: p.href })),
  ].slice(0, 7);

  return NextResponse.json({ routes, journeys, guides } satisfies SearchResults, { headers: { "Cache-Control": "private, max-age=30" } });
}
