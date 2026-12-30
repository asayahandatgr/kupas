import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BacktestResult, Bar, Strategy } from "@/lib/backtest/types";
import { createPublicClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/backtest/schema";
import { getPrices } from "./prices";
import { normalizeSnapshotRow as normalizeSnapshot } from "./snapshot-row";
import type { SnapshotRow } from "./snapshots";

/** Tag cache untuk semua data harga. Cron memanggil revalidateTag(PRICES_TAG) setelah selesai. */
export const PRICES_TAG = "prices";
const PAGE = 1000;

const STOCK_COLUMNS = "ticker, name, sector, sub_sector, board, is_lq45, is_listed, first_date";

export type Stock = {
  ticker: string;
  name: string;
  sector: string;
  sub_sector: string | null;
  board: string | null;
  is_lq45: boolean;
  is_listed: boolean;
  first_date: string | null;
};
export type StockWithSnapshot = Stock & { snapshot: SnapshotRow | null };

/** Baca semua baris per halaman, karena Supabase memotong hasil di 1.000 baris. */
async function selectAll<T>(
  build: (client: SupabaseClient, from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const client = createPublicClient();
  const out: T[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await build(client, offset, offset + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Semua saham yang masih tercatat di BEI beserta snapshot terbarunya, dan tanggal data terbaru. */
export async function getStockList(): Promise<{ stocks: StockWithSnapshot[]; dataDate: string | null }> {
  "use cache";
  cacheLife("hours");
  cacheTag(PRICES_TAG);

  const [stocks, snaps] = await Promise.all([
    selectAll<Stock>((c, from, to) =>
      c.from("stocks").select(STOCK_COLUMNS).eq("is_listed", true).order("ticker").range(from, to),
    ),
    selectAll<Record<string, unknown>>((c, from, to) => c.from("stock_snapshots").select("*").order("ticker").range(from, to)),
  ]);
  const byTicker = new Map(snaps.map((r) => [r.ticker as string, normalizeSnapshot(r)]));
  const merged = stocks.map((s) => ({ ...s, snapshot: byTicker.get(s.ticker) ?? null }));
  const dataDate = merged.reduce<string | null>(
    (max, s) => (s.snapshot && (!max || s.snapshot.date > max) ? s.snapshot.date : max),
    null,
  );
  return { stocks: merged, dataDate };
}

/** Tanggal data terbaru di seluruh pasar. Satu baris saja, jauh lebih ringan dari getStockList. */
export async function getMarketDate(): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PRICES_TAG);

  const { data, error } = await createPublicClient()
    .from("stock_snapshots")
    .select("date")
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.date as string | undefined) ?? null;
}

export async function getStock(ticker: string): Promise<StockWithSnapshot | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PRICES_TAG);

  const client = createPublicClient();
  const [stockRes, snapRes] = await Promise.all([
    client.from("stocks").select(STOCK_COLUMNS).eq("ticker", ticker).maybeSingle(),
    client.from("stock_snapshots").select("*").eq("ticker", ticker).maybeSingle(),
  ]);
  if (stockRes.error) throw new Error(stockRes.error.message);
  if (snapRes.error) throw new Error(snapRes.error.message);
  if (!stockRes.data) return null;
  return { ...(stockRes.data as Stock), snapshot: normalizeSnapshot(snapRes.data) };
}

/**
 * Data grafik: 5 tahun terakhir ditambah sekitar 200 hari bursa pemanasan
 * supaya SMA 200 sudah terisi di awal rentang 5 tahun.
 */
export async function getChartBars(ticker: string, lastDate: string): Promise<Bar[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PRICES_TAG);

  const from = addDays(lastDate, -(5 * 366 + 300));
  return getPrices(createPublicClient(), ticker, { from, to: lastDate });
}

export type TickerRange = { ticker: string; name: string; isLq45: boolean; firstDate: string; lastDate: string };

/** Rentang data per saham, untuk pilihan dan batas tanggal di form backtest. */
export async function getTickerRanges(): Promise<TickerRange[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PRICES_TAG);

  const { stocks } = await getStockList();
  return stocks
    .filter((s) => s.snapshot && s.first_date)
    .map((s) => ({
      ticker: s.ticker,
      name: s.name,
      isLq45: s.is_lq45,
      firstDate: s.first_date as string,
      lastDate: s.snapshot!.date,
    }));
}

export type StoredBacktest = {
  id: string;
  ticker: string;
  strategy: Strategy;
  params: { capital: number; buyFeePct: number; sellFeePct: number };
  start_date: string;
  end_date: string;
  result: BacktestResult;
  created_at: string;
  stock: { name: string } | null;
};

/** Hasil backtest tidak pernah berubah setelah disimpan, jadi boleh di-cache lama. */
export async function getBacktest(id: string): Promise<StoredBacktest | null> {
  "use cache";
  cacheLife("max");

  const { data, error } = await createPublicClient()
    .from("backtests")
    .select("id, ticker, strategy, params, start_date, end_date, result, created_at, stock:stocks(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as StoredBacktest) ?? null;
}
