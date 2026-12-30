import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/server";
import type { FundamentalRow } from "./fundamentals";
import { fetchNews, type NewsItem } from "./news";
import { getStockList, PRICES_TAG, type StockWithSnapshot } from "./queries";

export const FUNDAMENTALS_TAG = "fundamentals";

function normalize(r: Record<string, unknown>): FundamentalRow {
  const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    ticker: String(r.ticker),
    market_cap: n(r.market_cap),
    pe: n(r.pe),
    pbv: n(r.pbv),
    dividend_yield: n(r.dividend_yield),
    roe: n(r.roe),
    der: n(r.der),
    revenue: n(r.revenue),
    eps: n(r.eps),
    net_income: Array.isArray(r.net_income) ? (r.net_income as { year: number; value: number }[]) : [],
  };
}

export async function getFundamentals(ticker: string): Promise<(FundamentalRow & { updated_at: string }) | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(FUNDAMENTALS_TAG);
  const { data, error } = await createPublicClient().from("fundamentals").select("*").eq("ticker", ticker).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { ...normalize(data), updated_at: String(data.updated_at) } : null;
}

export type ScreenerStock = StockWithSnapshot & { fundamentals: FundamentalRow | null };

/** Semua saham dengan snapshot dan fundamental, untuk screener. */
export async function getScreenerData(): Promise<{ stocks: ScreenerStock[]; dataDate: string | null }> {
  "use cache";
  cacheLife("hours");
  cacheTag(PRICES_TAG);
  cacheTag(FUNDAMENTALS_TAG);
  const [{ stocks, dataDate }, funds] = await Promise.all([getStockList(), getAllFundamentals()]);
  const byTicker = new Map(funds.map((f) => [f.ticker, f]));
  return { stocks: stocks.map((s) => ({ ...s, fundamentals: byTicker.get(s.ticker) ?? null })), dataDate };
}

async function getAllFundamentals(): Promise<FundamentalRow[]> {
  const client = createPublicClient();
  const out: FundamentalRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("fundamentals").select("*").order("ticker").range(offset, offset + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []).map(normalize));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Berita terbaru per saham, disimpan 1 jam. */
export async function getNews(ticker: string, name: string): Promise<NewsItem[]> {
  "use cache";
  cacheLife("hours");
  return fetchNews(ticker, name).catch(() => []);
}

/** Berita di sekitar satu tanggal (2 hari sebelum sampai 1 hari sesudah), disimpan 1 hari. */
export async function getNewsAround(ticker: string, name: string, date: string): Promise<NewsItem[]> {
  "use cache";
  cacheLife("days");
  const d = new Date(`${date}T00:00:00Z`);
  const shift = (days: number) => new Date(d.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  return fetchNews(ticker, name, { after: shift(-3), before: shift(2), limit: 5 }).catch(() => []);
}
