import { describe, expect, it } from "vitest";
import { lotsAffordable, runBacktest } from "@/lib/backtest/engine";
import { cagrPct, maxDrawdownPct } from "@/lib/backtest/metrics";
import { backtestRequestSchema, fieldErrors } from "@/lib/backtest/schema";
import type { Bar } from "@/lib/backtest/types";

const day = (i: number) => `2024-01-${String(i + 1).padStart(2, "0")}`;
const bars = (rows: [open: number, close: number][]): Bar[] =>
  rows.map(([open, close], i) => ({
    date: day(i),
    open,
    close,
    high: Math.max(open, close),
    low: Math.min(open, close),
    volume: 1000,
  }));

// MA 1 vs MA 2: MA cepat = close, MA lambat = rata-rata 2 close terakhir.
const fastSlow = { type: "ma_cross" as const, fast: 1, slow: 2 };

describe("eksekusi di harga pembukaan hari berikutnya", () => {
  const data = bars([
    [100, 100], // 0 pemanasan
    [100, 100], // 1 awal periode
    [100, 110], // 2 sinyal beli (close naik memotong rata-rata)
    [120, 120], // 3 eksekusi beli di open 120, bukan close 110 kemarin
    [120, 90], // 4 sinyal jual
    [80, 80], // 5 eksekusi jual di open 80, bukan close 90 kemarin
    [80, 80], // 6
  ]);

  const result = runBacktest({
    bars: data,
    startIndex: 1,
    strategy: fastSlow,
    capital: 1_000_000,
    buyFeePct: 0,
    sellFeePct: 0,
  });

  it("memakai open hari t+1 untuk masuk dan keluar", () => {
    expect(result.trades).toHaveLength(1);
    const [trade] = result.trades;
    expect(trade.entryDate).toBe(day(3));
    expect(trade.entryPrice).toBe(120);
    expect(trade.exitDate).toBe(day(5));
    expect(trade.exitPrice).toBe(80);
  });

  it("membeli per lot dan menyimpan sisa sebagai kas", () => {
    // floor(1.000.000 / 12.000) = 83 lot, biaya 996.000, sisa kas 4.000.
    const [trade] = result.trades;
    expect(trade.lots).toBe(83);
    expect(result.finalValue).toBe(4_000 + 83 * 100 * 80);
    expect(trade.returnPct).toBeCloseTo((664_000 / 996_000 - 1) * 100, 10);
  });

  it("kurva ekuitas dimulai di awal periode", () => {
    expect(result.equityCurve[0].date).toBe(day(1));
    expect(result.equityCurve).toHaveLength(6);
  });
});

describe("sinyal di hari terakhir diabaikan", () => {
  it("tidak membeli kalau sinyal muncul di hari terakhir", () => {
    const data = bars([
      [100, 100],
      [100, 100],
      [100, 100],
      [100, 110], // sinyal beli di hari terakhir
    ]);
    const result = runBacktest({
      bars: data,
      startIndex: 1,
      strategy: fastSlow,
      capital: 1_000_000,
      buyFeePct: 0,
      sellFeePct: 0,
    });
    expect(result.tradeCount).toBe(0);
    expect(result.winRatePct).toBeNull();
    expect(result.finalValue).toBe(1_000_000);
  });
});

describe("posisi terbuka di akhir periode", () => {
  it("ditutup di close terakhir dengan biaya jual dan dihitung sebagai transaksi", () => {
    const data = bars([
      [100, 100],
      [100, 100],
      [100, 110], // sinyal beli
      [100, 120], // beli di open 100
      [120, 130], // tetap pegang
    ]);
    const result = runBacktest({
      bars: data,
      startIndex: 1,
      strategy: fastSlow,
      capital: 1_000_000,
      buyFeePct: 0,
      sellFeePct: 0.25,
    });
    expect(result.tradeCount).toBe(1);
    const [trade] = result.trades;
    expect(trade.closedAtEnd).toBe(true);
    expect(trade.exitPrice).toBe(130);
    // 100 lot × 100 × 130 × (1 − 0,0025)
    expect(result.finalValue).toBeCloseTo(1_300_000 * 0.9975, 6);
    expect(result.equityCurve.at(-1)?.value).toBe(result.finalValue);
    expect(result.winRatePct).toBe(100);
  });
});

describe("biaya transaksi", () => {
  it("menghitung lot dengan biaya beli", () => {
    // 1 lot harga 1.000 = 100.000 + 0,15% = 100.150 → 10 lot dari 1.050.000.
    expect(lotsAffordable(1_050_000, 1_000, 0.15)).toBe(10);
    expect(lotsAffordable(99_000, 1_000, 0)).toBe(0);
  });

  it("beli lalu simpan memakai biaya beli dan jual", () => {
    // RSI tidak pernah di bawah 1 pada harga naik, jadi strategi tidak bertransaksi.
    const data = bars([
      [1000, 1000],
      [1000, 1020],
      [1020, 1050],
      [1050, 1100],
    ]);
    const result = runBacktest({
      bars: data,
      startIndex: 0,
      strategy: { type: "rsi", period: 2, buyBelow: 1, sellAbove: 99 },
      capital: 10_000_000,
      buyFeePct: 0.15,
      sellFeePct: 0.25,
    });
    // 99 lot × 100.000 = 9.900.000, biaya 14.850, kas 85.150.
    // Jual 99 × 100 × 1.100 × 0,9975 = 10.862.775. Total 10.947.925.
    expect(result.buyAndHoldReturnPct).toBeCloseTo(9.47925, 6);
    expect(result.equityCurve.at(-1)?.buyAndHold).toBeCloseTo(10_947_925, 4);
    expect(result.finalValue).toBe(10_000_000);
  });
});

describe("penurunan terdalam", () => {
  it("mengukur penurunan terbesar dari puncak sebelumnya", () => {
    expect(maxDrawdownPct([100, 120, 90, 130, 65])).toBe(-50);
    expect(maxDrawdownPct([100, 110, 120])).toBe(0);
  });
});

describe("CAGR", () => {
  it("menghitung pertumbuhan tahunan", () => {
    // 2^(365,25 / 366) − 1 ≈ 99,72%
    expect(cagrPct(1_000_000, 2_000_000, "2020-01-01", "2021-01-01")).toBeCloseTo(99.72, 1);
    expect(cagrPct(1_000_000, 1_000_000, "2020-01-01", "2023-01-01")).toBe(0);
  });
});

describe("validasi input backtest", () => {
  const valid = {
    ticker: "bbca",
    strategy: { type: "ma_cross", fast: 20, slow: 50 },
    startDate: "2022-01-03",
    endDate: "2024-12-30",
    capital: 10_000_000,
    buyFeePct: 0.15,
    sellFeePct: 0.25,
  };

  it("menerima input default dan menormalkan kode saham", () => {
    const parsed = backtestRequestSchema.parse(valid);
    expect(parsed.ticker).toBe("BBCA");
  });

  it("menolak MA cepat yang tidak lebih kecil dari MA lambat", () => {
    const r = backtestRequestSchema.safeParse({ ...valid, strategy: { type: "ma_cross", fast: 50, slow: 50 } });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error)["strategy.fast"]).toMatch(/lebih kecil/);
  });

  it("menolak periode lebih dari 5 tahun", () => {
    const r = backtestRequestSchema.safeParse({ ...valid, startDate: "2018-01-01", endDate: "2024-01-02" });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error).endDate).toMatch(/5 tahun/);
  });

  it("menolak batas RSI yang terbalik", () => {
    const r = backtestRequestSchema.safeParse({
      ...valid,
      strategy: { type: "rsi", period: 14, buyBelow: 70, sellAbove: 30 },
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error)["strategy.buyBelow"]).toBeDefined();
  });

  it("menolak modal dan biaya di luar rentang", () => {
    const r = backtestRequestSchema.safeParse({ ...valid, capital: 500_000, sellFeePct: 2 });
    expect(r.success).toBe(false);
    if (!r.success) {
      const errors = fieldErrors(r.error);
      expect(errors.capital).toBeDefined();
      expect(errors.sellFeePct).toBeDefined();
    }
  });
});
