/**
 * Judul berita dari Google News RSS. Kupas hanya menampilkan judul, sumber, tanggal, dan tautan
 * ke situs aslinya. Isi berita tidak disalin.
 */

export type NewsItem = { title: string; source: string; url: string; publishedAt: string };

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .trim();
}

export function parseRss(xml: string, limit = 10): NewsItem[] {
  const items: NewsItem[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1];
    const get = (tag: string) => block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? "";
    const source = decodeEntities(get("source"));
    let title = decodeEntities(get("title"));
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    const url = decodeEntities(get("link"));
    const date = new Date(get("pubDate"));
    if (!title || !url.startsWith("https://") || Number.isNaN(date.getTime())) continue;
    items.push({ title, source, url, publishedAt: date.toISOString() });
    if (items.length >= limit) break;
  }
  return items;
}

/** Cari berita saham. `after`/`before` (YYYY-MM-DD) membatasi tanggal terbit. */
export async function fetchNews(
  ticker: string,
  name: string,
  opts: { after?: string; before?: string; limit?: number } = {},
): Promise<NewsItem[]> {
  const shortName = name.split(" ").slice(0, 3).join(" ");
  let q = `("${ticker}" OR "${shortName}") saham`;
  if (opts.after) q += ` after:${opts.after}`;
  if (opts.before) q += ` before:${opts.before}`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=id&gl=ID&ceid=ID:id`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Google News HTTP ${res.status}`);
  const items = parseRss(await res.text(), 40);
  // Urutkan dari yang terbaru dan buang judul ganda dari sumber berbeda.
  const seen = new Set<string>();
  return items
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((i) => {
      const key = i.title.toLowerCase().slice(0, 60);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, opts.limit ?? 8);
}
