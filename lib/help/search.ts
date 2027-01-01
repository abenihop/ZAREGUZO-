/** Help centre search, shared by the server and the browser (no heavy imports here). */
export type HelpIndexItem = {
  slug: string;
  category: string;
  title: string;
  summary: string;
  /** Search words and the title in the other language. */
  meta: string;
  body: string;
};

const norm = (s: string) => s.toLowerCase().normalize("NFKC");
// Little words that would match almost every article.
const STOP = new Set(["the", "a", "an", "my", "i", "is", "do", "does", "how", "what", "can", "to", "of", "if", "it", "in", "on", "for", "and", "or", "me", "be", "are", "why", "when", "where"]);

/** Drops simple English endings: "parcels" finds "parcel", "cancelled" finds "cancellation". */
function stemOf(w: string): string {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && (w.endsWith("ed") || w.endsWith("es"))) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

/**
 * Every meaningful word must appear somewhere in the article. Title matches
 * rank first, then the summary and search words, then the body.
 */
export function searchHelpIndex(items: HelpIndexItem[], query: string, limit = 20): HelpIndexItem[] {
  const all = norm(query).split(/[\s?.,!:;'"’()\/፣።፤፥]+/).filter((w) => w.length >= 2);
  const words = all.filter((w) => !STOP.has(w));
  const use = words.length ? words : all;
  if (!use.length) return [];
  const phrase = all.join(" ");
  const scored = items.map((a) => {
    const title = norm(a.title);
    const meta = norm(`${a.summary} ${a.meta}`);
    const body = norm(a.body);
    // A whole-phrase match ("where is my parcel") beats scattered words.
    let score = phrase.length >= 4 && (title.includes(phrase) || meta.includes(phrase)) ? 10 : 0;
    for (const w of use) {
      const stem = stemOf(w);
      if (title.includes(stem)) score += 5;
      else if (meta.includes(stem)) score += 3;
      else if (body.includes(stem)) score += 1;
      else return { a, score: 0 };
    }
    return { a, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((s) => s.a);
}
