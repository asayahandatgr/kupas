import { isMarketOpen, wibDate, type LiveQuote } from "@/lib/live";
import { yahooSymbol } from "./yahoo";

const BASE = "https://query1.finance.yahoo.com/v8/finance";
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
  Accept: "application/json",
};
const SPARK_BATCH = 15;

type Period = { start: number; end: number };

type ChartJson = {
  chart: {
    result:
      | {
          meta: {
            regularMarketPrice?: number;
            regularMarketTime?: number;
            previousClose?: number;
            chartPreviousClose?: number;
            regularMarketDayHigh?: number;
            regularMarketDayLow?: number;
            regularMarketVolume?: number;
            currentTradingPeriod?: { regular?: Period };
          };
          timestamp?: number[];
          indicators: { quote: { open: (number | null)[] }[] };
        }[]
      | null;
    error: { description: string } | null;
  };
};

type SparkJson = Record<
  string,
  {
    symbol: string;
    timestamp?: number[];
    close?: (number | null)[];
    previousClose?: number | null;
    chartPreviousClose?: number | null;
    end?: number;
  }
>;

const pct = (price: number, prev: number | null | undefined) => (prev ? (price / prev - 1) * 100 : null);

/** Data 5 menit hari ini untuk satu saham. */
export function parseLiveChart(json: ChartJson, ticker: string, nowSeconds: number): LiveQuote {
  if (json.chart.error) throw new Error(`Yahoo: ${json.chart.error.description}`);
  const result = json.chart.result?.[0];
  const meta = result?.meta;
  if (!meta?.regularMarketPrice || !meta.regularMarketTime) throw new Error("Yahoo: harga terkini tidak tersedia");
  const prevClose = meta.previousClose ?? meta.chartPreviousClose ?? null;
  const open = result?.indicators.quote[0]?.open.find((v) => v != null) ?? null;
  const date = wibDate(meta.regularMarketTime);
  return {
    ticker,
    price: meta.regularMarketPrice,
    prevClose,
    changePct: pct(meta.regularMarketPrice, prevClose),
    time: meta.regularMarketTime,
    date,
    dayOpen: open,
    dayHigh: meta.regularMarketDayHigh ?? null,
    dayLow: meta.regularMarketDayLow ?? null,
    volume: meta.regularMarketVolume ?? null,
    marketOpen: isMarketOpen(date, nowSeconds),
  };
}

/** Harga terakhir banyak saham sekaligus dari endpoint spark. */
export function parseSpark(json: SparkJson, nowSeconds: number): LiveQuote[] {
  const out: LiveQuote[] = [];
  for (const item of Object.values(json)) {
    const ts = item.timestamp ?? [];
    const closes = item.close ?? [];
    let i = closes.length - 1;
    while (i >= 0 && closes[i] == null) i--;
    if (i < 0 || ts[i] === undefined) continue;
    const price = closes[i] as number;
    const prevClose = item.previousClose ?? item.chartPreviousClose ?? null;
    const date = wibDate(ts[i]);
    out.push({
      ticker: item.symbol.replace(/\.JK$/, ""),
      price,
      prevClose,
      changePct: pct(price, prevClose),
      time: ts[i],
      date,
      dayOpen: null,
      dayHigh: null,
      dayLow: null,
      volume: null,
      marketOpen: isMarketOpen(date, nowSeconds),
    });
  }
  return out;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchLiveQuote(ticker: string): Promise<LiveQuote> {
  const json = await getJson<ChartJson>(
    `${BASE}/chart/${encodeURIComponent(yahooSymbol(ticker))}?range=1d&interval=5m`,
  );
  return parseLiveChart(json, ticker, Math.floor(Date.now() / 1000));
}

export async function fetchLiveQuotes(tickers: string[]): Promise<LiveQuote[]> {
  const batches: string[][] = [];
  for (let i = 0; i < tickers.length; i += SPARK_BATCH) batches.push(tickers.slice(i, i + SPARK_BATCH));
  const now = Math.floor(Date.now() / 1000);
  const results = await Promise.allSettled(
    batches.map((b) =>
      getJson<SparkJson>(
        `${BASE}/spark?symbols=${b.map((t) => encodeURIComponent(yahooSymbol(t))).join(",")}&range=1d&interval=5m`,
      ),
    ),
  );
  const quotes = results.flatMap((r) => (r.status === "fulfilled" ? parseSpark(r.value, now) : []));
  if (quotes.length === 0) throw new Error("Yahoo tidak mengembalikan harga terkini");
  return quotes;
}
