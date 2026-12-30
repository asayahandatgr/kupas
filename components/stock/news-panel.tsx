import type { Bar } from "@/lib/backtest/types";
import type { NewsItem } from "@/lib/data/news";
import { getNews, getNewsAround } from "@/lib/data/queries-extra";
import { formatDate, formatPct } from "@/lib/format";

const BIG_MOVE_PCT = 4;
const LOOKBACK_DAYS = 20;

/** Pergerakan harian terbesar dalam 20 hari bursa terakhir, kalau minimal 4%. */
export function biggestMove(bars: readonly Bar[]): { date: string; changePct: number } | null {
  let best: { date: string; changePct: number } | null = null;
  for (let i = Math.max(1, bars.length - LOOKBACK_DAYS); i < bars.length; i++) {
    const changePct = (bars[i].close / bars[i - 1].close - 1) * 100;
    if (Math.abs(changePct) >= BIG_MOVE_PCT && (!best || Math.abs(changePct) > Math.abs(best.changePct))) {
      best = { date: bars[i].date, changePct };
    }
  }
  return best;
}

export async function NewsPanel({ ticker, name, bars }: { ticker: string; name: string; bars: Bar[] }) {
  const move = biggestMove(bars);
  const [latest, around] = await Promise.all([
    getNews(ticker, name),
    move ? getNewsAround(ticker, name, move.date) : Promise.resolve([]),
  ]);

  return (
    <div>
      {move && (
        <div className="border-y-2 border-ink py-3">
          <p className="font-semibold">
            Harga {ticker} {move.changePct > 0 ? "naik" : "turun"} {formatPct(Math.abs(move.changePct), 1)} pada{" "}
            {formatDate(move.date)}.
          </p>
          {around.length > 0 ? (
            <>
              <p className="mt-1 text-sm text-ink-soft">Berita yang terbit di sekitar tanggal itu:</p>
              <NewsList items={around} />
            </>
          ) : (
            <p className="mt-1 text-sm text-ink-soft">Tidak ada berita yang ditemukan di sekitar tanggal itu.</p>
          )}
        </div>
      )}

      <p className="mt-4 font-semibold">Berita terbaru</p>
      {latest.length > 0 ? (
        <NewsList items={latest} />
      ) : (
        <p className="mt-1 text-sm text-ink-soft">Belum ada berita yang ditemukan, atau sumber berita sedang tidak bisa diakses.</p>
      )}
      <p className="mt-3 text-xs text-ink-soft">
        Judul berita dari Google News, tautan menuju situs aslinya. Kupas tidak memastikan sebuah berita menjadi penyebab
        pergerakan harga.
      </p>
    </div>
  );
}

function NewsList({ items }: { items: NewsItem[] }) {
  return (
    <ul className="mt-2 divide-y divide-rule">
      {items.map((n) => (
        <li key={n.url} className="py-2">
          <a href={n.url} target="_blank" rel="noopener noreferrer nofollow" className="link font-semibold">
            {n.title}
          </a>
          <p className="mt-0.5 text-xs text-ink-soft">
            {n.source} · {formatDate(n.publishedAt.slice(0, 10), true)}
          </p>
        </li>
      ))}
    </ul>
  );
}
