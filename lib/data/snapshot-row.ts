import type { SnapshotRow } from "./snapshots";

/** Ubah baris `stock_snapshots` dari Supabase (numeric bisa berupa string) menjadi angka. */
export function normalizeSnapshotRow(row: Record<string, unknown> | null): SnapshotRow | null {
  if (!row) return null;
  const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    ticker: String(row.ticker),
    date: String(row.date),
    close: Number(row.close),
    change_1d_pct: n(row.change_1d_pct),
    change_1m_pct: n(row.change_1m_pct),
    change_1y_pct: n(row.change_1y_pct),
    sma20: n(row.sma20),
    sma50: n(row.sma50),
    sma200: n(row.sma200),
    rsi14: n(row.rsi14),
    macd: n(row.macd),
    macd_signal: n(row.macd_signal),
    volume: Number(row.volume ?? 0),
    volume_avg20: n(row.volume_avg20),
    high_52w: n(row.high_52w),
    low_52w: n(row.low_52w),
    sparkline: Array.isArray(row.sparkline) ? row.sparkline.map(Number) : [],
  };
}
