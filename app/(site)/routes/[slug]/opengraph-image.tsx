import { ogCard, OG_SIZE } from "@/lib/og/card";
import { ROUTES, routeBySlug } from "@/lib/routes-data";
import { formatMoney } from "@/lib/format";

export const alt = "Zareguzo route delivery";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return ROUTES.map((r) => ({ slug: r.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const r = routeBySlug((await params).slug);
  if (!r) return ogCard({ eyebrow: "Peer-to-peer delivery", title: "Send parcels with a verified traveller", subtitle: "zareguzo.site" });
  const price = `${formatMoney(r.priceFrom.amount, r.priceFrom.currency)}/kg`;
  return ogCard({
    accent: "amber",
    eyebrow: r.kind === "feeder" ? "Same-day UK corridor" : r.directFlight ? "Direct flights · Peer-to-peer delivery" : r.connectsVia ? `Via ${r.connectsVia} · Peer-to-peer delivery` : "Peer-to-peer delivery",
    title: `${r.from} to ${r.to}`,
    subtitle: `From ${price}. A verified traveller already flying the route carries your parcel. Journey about ${r.hours} hours.`,
  });
}
