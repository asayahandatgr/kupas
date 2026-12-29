import type { SupabaseClient } from "@supabase/supabase-js";
import type { Bar } from "@/lib/backtest/types";
import { getLatestPrices } from "./prices";
import { computeSnapshot, SNAPSHOT_LOOKBACK } from "./snapshots";
import { fetchDailyBars, type YahooRange } from "./yahoo";

export const FULL_RANGE: YahooRange = "10y";
const SPLIT_THRESHOLD = 0.01; // selisih close > 1% dianggap stock split
const UPSERT_BATCH = 1000;

export type TickerOutcome = { ticker: string; rows: number; refetched: boolean };
export type UpdateReport = {
  updated: TickerOutcome[];
  failed: { ticker: string; reason: string }[];
};

/**
 * Ambil data terbaru untuk setiap ticker di tabel `stocks`, upsert ke `daily_prices`,
 * lalu hitung ulang `stock_snapshots`. Idempoten karena upsert memakai (ticker, date).
 * Kegagalan satu ticker tidak menghentikan ticker lain.
 */
export async function updateAllPrices(
  client: SupabaseClient,
  opts: { range?: YahooRange; concurrency?: number; tickers?: string[]; log?: (msg: string) => void } = {},
): Promise<UpdateReport> {
  const range = opts.range ?? "1mo";
  const log = opts.log ?? (() => {});
  const tickers = opts.tickers ?? (await listTickers(client));
  const report: UpdateReport = { updated: [], failed: [] };

  await pool(tickers, opts.concurrency ?? 5, async (ticker) => {
    try {
      const outcome = await updateTicker(client, ticker, range);
      report.updated.push(outcome);
      log(`${ticker}: ${outcome.rows} baris${outcome.refetched ? " (ambil ulang penuh, kemungkinan stock split)" : ""}`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      report.failed.push({ ticker, reason });
      log(`${ticker}: GAGAL ${reason}`);
    }
  });

  report.updated.sort((a, b) => a.ticker.localeCompare(b.ticker));
  report.failed.sort((a, b) => a.ticker.localeCompare(b.ticker));
  return report;
}

export async function updateTicker(client: SupabaseClient, ticker: string, range: YahooRange): Promise<TickerOutcome> {
  let bars = await fetchDailyBars(ticker, range);
  if (bars.length === 0) throw new Error("Yahoo tidak mengembalikan data");

  let refetched = false;
  if (range !== FULL_RANGE && (await looksLikeSplit(client, ticker, bars))) {
    // Data lama belum disesuaikan dengan split. Timpa semuanya dengan data 10 tahun terbaru.
    bars = await fetchDailyBars(ticker, FULL_RANGE);
    refetched = true;
  }

  await upsertBars(client, ticker, bars);
  if (refetched) {
    // Hapus sisa baris yang lebih tua dari data baru (upsert dulu supaya tidak ada jeda tanpa data).
    const { error } = await client.from("daily_prices").delete().eq("ticker", ticker).lt("date", bars[0].date);
    if (error) throw new Error(`Gagal menghapus data lama: ${error.message}`);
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

async function listTickers(client: SupabaseClient): Promise<string[]> {
  const { data, error } = await client.from("stocks").select("ticker").order("ticker");
  if (error) throw new Error(`Gagal membaca daftar saham: ${error.message}`);
  return (data ?? []).map((r) => r.ticker as string);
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
