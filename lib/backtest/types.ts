export type Bar = {
  date: string; // YYYY-MM-DD, zona WIB
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type Strategy =
  | { type: "ma_cross"; fast: number; slow: number }
  | { type: "rsi"; period: number; buyBelow: number; sellAbove: number };

export type BacktestInput = {
  /** Semua bar, termasuk data pemanasan sebelum periode. Urut dari lama ke baru. */
  bars: readonly Bar[];
  /** Indeks bar pertama di dalam periode backtest. */
  startIndex: number;
  strategy: Strategy;
  capital: number;
  /** Persen, contoh 0.15 untuk 0,15%. */
  buyFeePct: number;
  sellFeePct: number;
};

export type Trade = {
  entryDate: string;
  entryPrice: number;
  exitDate: string;
  exitPrice: number;
  lots: number;
  returnPct: number;
  /** true kalau posisi masih terbuka di akhir periode dan ditutup di harga penutupan terakhir. */
  closedAtEnd: boolean;
};

export type EquityPoint = { date: string; value: number; buyAndHold: number };

export type BacktestResult = {
  finalValue: number;
  totalReturnPct: number;
  cagrPct: number;
  maxDrawdownPct: number;
  tradeCount: number;
  winRatePct: number | null;
  buyAndHoldReturnPct: number;
  equityCurve: EquityPoint[];
  trades: Trade[];
};
