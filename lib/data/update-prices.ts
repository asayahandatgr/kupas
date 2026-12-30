import type { SupabaseClient } from "@supabase/supabase-js";
import type { Bar } from "@/lib/backtest/types";
import { inTradingWindow, wibDate } from "@/lib/live";
import { getLatestPrices } from "./prices";
import { computeSnapshot, SNAPSHOT_LOOKBACK } from "./snapshots";
import { fetchDailyBars, type YahooRange } from "./yahoo";

/** Buang candle hari ini kalau bursa belum tutup, karena harganya belum final. */
export function withoutUnfinishedDay(bars: Bar[], nowSeconds = Math.floor(Date.now() / 1000)): Bar[] {
  if (!inTradingWindow(nowSeconds)) return bars;
  const today = wibDate(nowSeconds);
  return bars.filter((b) => b.date !== today);
}

/** LQ45 disimpan 10 tahun (backtest 5 tahun + pemanasan), saham lain 5 tahun supaya muat di Supabase gratis. */
export const LQ45_RANGE: YahooRange = "10y";
export const OTHER_RANGE: YahooRange = "5y";
export const fullRangeFor = (isLq45: boolean) => (isLq45 ? LQ45_RANGE : OTHER_RANGE);

const SPLIT_THRESHOLD = 0.01; // selisih close > 1% dianggap stock split
const UPSERT_BATCH = 1000;
const PAGE = 1000;

export type StockRef = { ticker: string; isLq45: boolean };
export type TickerOutcome = { ticker: string; rows: number; refetched: boolean };
export type UpdateReport = {
  updated: TickerOutcome[];
  failed: { ticker: string; reason: string }[];
};

/**
 * Ambil data terbaru untuk saham yang masih tercatat, upsert ke `daily_prices`,
 * lalu hitung ulang `stock_snapshots`. Idempoten karena upsert memakai (ticker, date).
 * Kegagalan satu saham tidak menghentikan saham lain.
 *
 * `shard`/`shards` membagi daftar saham menjadi beberapa giliran, supaya satu panggilan cron
 * selesai di bawah batas 300 detik Vercel Hobby.
 */
export async function updateAllPrices(
  client: SupabaseClient,
  opts: {
    range?: YahooRange;
    concurrency?: number;
    stocks?: StockRef[];
    shard?: number;
    shards?: number;
    log?: (msg: string) => void;
  } = {},
): Promise<UpdateReport> {
  const range = opts.range ?? "1mo";
  const log = opts.log ?? (() => {});
  let stocks = opts.stocks ?? (await listStocks(client));
  if (opts.shards && opts.shards > 1) {
    const shard = opts.shard ?? 0;
    stocks = stocks.filter((_, i) => i % opts.shards! === shard);
  }
  const report: UpdateReport = { updated: [], failed: [] };

  await pool(stocks, opts.concurrency ?? 6, async (s) => {
    try {
      const outcome = await updateTicker(client, s, range);
      report.updated.push(outcome);
      log(`${s.ticker}: ${outcome.rows} baris${outcome.refetched ? " (ambil ulang penuh, kemungkinan stock split)" : ""}`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      report.failed.push({ ticker: s.ticker, reason });
      log(`${s.ticker}: GAGAL ${reason}`);
    }
  });

  report.updated.sort((a, b) => a.ticker.localeCompare(b.ticker));
  report.failed.sort((a, b) => a.ticker.localeCompare(b.ticker));
  return report;
}

export async function updateTicker(client: SupabaseClient, stock: StockRef, range: YahooRange): Promise<TickerOutcome> {
  const { ticker } = stock;
  const full = fullRangeFor(stock.isLq45);
  let bars = withoutUnfinishedDay(await fetchDailyBars(ticker, range));
  // Tidak ada transaksi di rentang ini (misalnya saham disuspensi). Bukan kegagalan.
  if (bars.length === 0 && range !== full) return { ticker, rows: 0, refetched: false };
  if (bars.length === 0) throw new Error("Yahoo tidak mengembalikan data");

  let refetched = range === full;
  if (!refetched && (await looksLikeSplit(client, ticker, bars))) {
    // Data lama belum disesuaikan dengan split. Timpa semuanya dengan data penuh terbaru.
    bars = withoutUnfinishedDay(await fetchDailyBars(ticker, full));
    refetched = true;
  }

  await upsertBars(client, ticker, bars);
  // Kalau dijalankan saat bursa masih buka, hapus candle hari ini yang mungkin tersimpan sebelumnya.
  // Candle hari ini baru disimpan setelah bursa tutup, supaya "harga penutupan" benar-benar penutupan.
  const now = Math.floor(Date.now() / 1000);
  if (inTradingWindow(now)) {
    const { error } = await client.from("daily_prices").delete().eq("ticker", ticker).eq("date", wibDate(now));
    if (error) throw new Error(`Gagal menghapus candle hari ini: ${error.message}`);
  }
  if (refetched) {
    // Hapus sisa baris yang lebih tua dari data baru (upsert dulu supaya tidak ada jeda tanpa data).
    const { error } = await client.from("daily_prices").delete().eq("ticker", ticker).lt("date", bars[0].date);
    if (error) throw new Error(`Gagal menghapus data lama: ${error.message}`);
    const { error: e2 } = await client.from("stocks").update({ first_date: bars[0].date }).eq("ticker", ticker);
    if (e2) throw new Error(`Gagal menyimpan tanggal data pertama: ${e2.message}`);
  }
  await refreshSnapshot(client, ticker);
  return { ticker, rows: bars.length, refetched };
}

async function looksLikeSplit(client: SupabaseClient, ticker: string, fresh: Bar[]): Promise<boolean> {
  const { data, error } = await client
    .from("daily_prices")
    .select("date, close")
    .eq("ticker", ticker)
    .in(
      "date",
      fresh.map((b) => b.date),
    );
  if (error) throw new Error(`Gagal membaca data lama: ${error.message}`);
  const stored = new Map((data ?? []).map((r) => [r.date as string, Number(r.close)]));
  return fresh.some((b) => {
    const old = stored.get(b.date);
    return old !== undefined && old > 0 && Math.abs(b.close / old - 1) > SPLIT_THRESHOLD;
  });
}

async function upsertBars(client: SupabaseClient, ticker: string, bars: Bar[]) {
  for (let i = 0; i < bars.length; i += UPSERT_BATCH) {
    const chunk = bars.slice(i, i + UPSERT_BATCH).map((b) => ({ ticker, ...b }));
    const { error } = await client.from("daily_prices").upsert(chunk, { onConflict: "ticker,date" });
    if (error) throw new Error(`Gagal menyimpan harga: ${error.message}`);
  }
}

export async function refreshSnapshot(client: SupabaseClient, ticker: string) {
  const bars = await getLatestPrices(client, ticker, SNAPSHOT_LOOKBACK);
  const snapshot = computeSnapshot(ticker, bars);
  if (!snapshot) return;
  const { error } = await client
    .from("stock_snapshots")
    .upsert({ ...snapshot, updated_at: new Date().toISOString() }, { onConflict: "ticker" });
  if (error) throw new Error(`Gagal menyimpan snapshot: ${error.message}`);
}

/**
 * Saham yang masih tercatat dan sudah punya data, urut kode. Saham tanpa data sama sekali
 * (Yahoo tidak punya) dilewati; jalankan `npm run backfill -- --missing` untuk mencobanya lagi.
 */
export async function listStocks(client: SupabaseClient): Promise<StockRef[]> {
  const out: StockRef[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await client
      .from("stocks")
      .select("ticker, is_lq45")
      .eq("is_listed", true)
      .not("first_date", "is", null)
      .order("ticker")
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(`Gagal membaca daftar saham: ${error.message}`);
    out.push(...(data ?? []).map((r) => ({ ticker: r.ticker as string, isLq45: Boolean(r.is_lq45) })));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

async function pool<T>(items: T[], size: number, worker: (item: T) => Promise<void>) {
  let next = 0;
  const runners = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await worker(item);
    }
  });
  await Promise.all(runners);
}
