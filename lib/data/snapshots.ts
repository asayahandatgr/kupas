import type { Bar } from "@/lib/backtest/types";
import { macd, rsi, sma } from "@/lib/indicators";

/** Jumlah bar yang cukup untuk menghitung semua kolom snapshot (SMA 200, 252 hari, MACD). */
export const SNAPSHOT_LOOKBACK = 400;

export const TRADING_DAYS_1M = 21;
export const TRADING_DAYS_1Y = 252;
export const SPARKLINE_DAYS = 22;

export type SnapshotRow = {
  ticker: string;
  date: string;
  close: number;
  change_1d_pct: number | null;
  change_1m_pct: number | null;
  change_1y_pct: number | null;
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  rsi14: number | null;
  macd: number | null;
  macd_signal: number | null;
  volume: number;
  volume_avg20: number | null;
  high_52w: number | null;
  low_52w: number | null;
  sparkline: number[];
};

/** Hitung snapshot dari bar harian yang urut dari lama ke baru. Definisi di design.md bagian 8. */
export function computeSnapshot(ticker: string, bars: readonly Bar[]): SnapshotRow | null {
  const n = bars.length;
  if (n === 0) return null;
  const closes = bars.map((b) => b.close);
  const last = n - 1;
  const close = closes[last];

  const changeVs = (daysBack: number) => {
    const i = last - daysBack;
    return i >= 0 ? (close / closes[i] - 1) * 100 : null;
  };

  const volumes = bars.map((b) => b.volume);
  const { macd: macdLine, signal } = macd(closes);
  const window52 = bars.slice(Math.max(0, n - TRADING_DAYS_1Y));
  const has52 = n >= TRADING_DAYS_1Y;

  return {
    ticker,
    date: bars[last].date,
    close,
    change_1d_pct: changeVs(1),
    change_1m_pct: changeVs(TRADING_DAYS_1M),
    change_1y_pct: changeVs(TRADING_DAYS_1Y),
    sma20: sma(closes, 20)[last],
    sma50: sma(closes, 50)[last],
    sma200: sma(closes, 200)[last],
    rsi14: rsi(closes, 14)[last],
    macd: macdLine[last],
    macd_signal: signal[last],
    volume: volumes[last],
    volume_avg20: sma(volumes, 20)[last],
    high_52w: has52 ? Math.max(...window52.map((b) => b.high)) : null,
    low_52w: has52 ? Math.min(...window52.map((b) => b.low)) : null,
    sparkline: closes.slice(Math.max(0, n - SPARKLINE_DAYS)),
  };
}
