import type { SupabaseClient } from "@supabase/supabase-js";
import type { Bar } from "@/lib/backtest/types";

const PAGE = 1000; // batas baris per respons Supabase

type PriceRow = { date: string; open: number; high: number; low: number; close: number; volume: number };

/**
 * Ambil harga harian urut dari lama ke baru. Membaca per halaman 1.000 baris,
 * karena Supabase memotong hasil query di 1.000 baris tanpa error.
 */
export async function getPrices(
  client: SupabaseClient,
  ticker: string,
  opts: { from?: string; to?: string } = {},
): Promise<Bar[]> {
  const out: Bar[] = [];
  for (let offset = 0; ; offset += PAGE) {
    let q = client
      .from("daily_prices")
      .select("date, open, high, low, close, volume")
      .eq("ticker", ticker)
      .order("date", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (opts.from) q = q.gte("date", opts.from);
    if (opts.to) q = q.lte("date", opts.to);
    const { data, error } = await q;
    if (error) throw new Error(`Gagal membaca harga ${ticker}: ${error.message}`);
    const rows = (data ?? []) as PriceRow[];
    for (const r of rows) {
      out.push({
        date: r.date,
        open: Number(r.open),
        high: Number(r.high),
        low: Number(r.low),
        close: Number(r.close),
        volume: Number(r.volume),
      });
    }
    if (rows.length < PAGE) break;
  }
  return out;
}

/** Ambil n bar terakhir (n ≤ 1.000), urut dari lama ke baru. */
export async function getLatestPrices(client: SupabaseClient, ticker: string, n: number): Promise<Bar[]> {
  const { data, error } = await client
    .from("daily_prices")
    .select("date, open, high, low, close, volume")
    .eq("ticker", ticker)
    .order("date", { ascending: false })
    .limit(Math.min(n, PAGE));
  if (error) throw new Error(`Gagal membaca harga ${ticker}: ${error.message}`);
  return ((data ?? []) as PriceRow[])
    .map((r) => ({
      date: r.date,
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      volume: Number(r.volume),
    }))
    .reverse();
}
