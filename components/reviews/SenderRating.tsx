import Link from "next/link";
import { Star } from "lucide-react";
import type { Translator } from "@/lib/i18n/translate";

/** "★ 4.8 · 12 traveller reviews", or "New sender". */
export function SenderStars({ t, avg, count }: { t: Translator; avg: number | null; count: number }) {
  if (!avg || count === 0) return <span className="badge-info">{t("senderProfile.newSender")}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-ink-muted">
      <Star aria-hidden className="h-4 w-4 fill-accent-500 text-accent-500" />
      <span className="font-bold text-ink">{Number(avg).toFixed(1)}</span>
      <span>· {count === 1 ? t("senderProfile.oneReview") : t("senderProfile.reviews", { count })}</span>
    </span>
  );
}

/** Sender's name linking to their profile, with their rating underneath. */
export function SenderRating({ t, id, name, avg, count }: { t: Translator; id: string; name: string; avg: number | null; count: number }) {
  return (
    <span className="block">
      <Link href={`/senders/${id}`} className="font-bold text-brand-600 hover:underline">{name}</Link>
      <span className="mt-1 block text-sm font-normal">
        <SenderStars t={t} avg={avg} count={count} />
      </span>
    </span>
  );
}
