import type { Bar } from "@/lib/backtest/types";

/**
 * Pengambil data harian dari endpoint chart Yahoo Finance (tidak resmi).
 * Hanya dipanggil oleh cron dan script. Halaman website membaca database.
 */

export type YahooRange = "5d" | "1mo" | "3mo" | "1y" | "5y" | "10y";

const BASE = "https://query1.finance.yahoo.com/v8/finance/chart";
const WIB_OFFSET_SECONDS = 7 * 3600;
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
  Accept: "application/json",
};

type ChartResponse = {
  chart: {
    result:
      | {
          meta?: { gmtoffset?: number };
          timestamp?: number[];
          indicators: {
            quote: {
              open: (number | null)[];
              high: (number | null)[];
              low: (number | null)[];
              close: (number | null)[];
              volume: (number | null)[];
            }[];
          };
        }[]
      | null;
    error: { code: string; description: string } | null;
  };
};

export function yahooSymbol(ticker: string) {
  return `${ticker}.JK`;
}

export async function fetchDailyBars(ticker: string, range: YahooRange): Promise<Bar[]> {
  const url = `${BASE}/${encodeURIComponent(yahooSymbol(ticker))}?range=${range}&interval=1d`;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20_000), cache: "no-store" });
      if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
      return parseChart((await res.json()) as ChartResponse);
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 800));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/** Ubah respons chart menjadi bar harian. Baris yang tidak lengkap atau volume 0 dilewati. */
export function parseChart(json: ChartResponse): Bar[] {
  if (json.chart.error) throw new Error(`Yahoo: ${json.chart.error.description}`);
  const result = json.chart.result?.[0];
  if (!result) throw new Error("Yahoo: respons kosong");
  const timestamps = result.timestamp ?? [];
  const quote = result.indicators.quote[0];
  const offset = result.meta?.gmtoffset ?? WIB_OFFSET_SECONDS;

  const byDate = new Map<string, Bar>();
  for (let i = 0; i < timestamps.length; i++) {
    const open = quote.open[i];
    const high = quote.high[i];
    const low = quote.low[i];
    const close = quote.close[i];
    const volume = quote.volume[i];
    if (open == null || high == null || low == null || close == null || volume == null) continue;
    if (volume === 0) continue;
    const date = new Date((timestamps[i] + offset) * 1000).toISOString().slice(0, 10);
    byDate.set(date, {
      date,
      open: round4(open),
      high: round4(high),
      low: round4(low),
      close: round4(close),
      volume: Math.round(volume),
    });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

const round4 = (n: number) => Math.round(n * 10_000) / 10_000;
