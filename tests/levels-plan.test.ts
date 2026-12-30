import { describe, expect, it } from "vitest";
import type { Bar } from "@/lib/backtest/types";
import { clusterPivots, computeLevels, findPivots } from "@/lib/levels";
import { computePlan, moveFrequency, onTick, tickSize } from "@/lib/trade-plan";

const mk = (rows: [high: number, low: number, close?: number][]): Bar[] =>
  rows.map(([high, low, close], i) => ({
    date: `2026-01-${String(i + 1).padStart(2, "0")}`,
    open: close ?? (high + low) / 2,
    high,
    low,
    close: close ?? (high + low) / 2,
    volume: 1000,
  }));

describe("titik balik", () => {
  it("menemukan high dan low lokal dengan jendela 2 hari", () => {
    const bars = mk([
      [10, 8],
      [11, 9],
      [15, 12], // puncak
      [12, 10],
      [11, 7], // lembah
      [12, 9],
      [13, 10],
    ]);
    const pivots = findPivots(bars, 2);
    expect(pivots.filter((p) => p.type === "high").map((p) => p.index)).toEqual([2]);
    expect(pivots.filter((p) => p.type === "low").map((p) => p.index)).toEqual([4]);
  });

  it("tidak memakai bar di ujung yang belum terkonfirmasi", () => {
    const bars = mk([
      [10, 9],
      [11, 9],
      [12, 9],
      [20, 9], // tertinggi, tapi hanya 1 bar sesudahnya
      [11, 9],
    ]);
    expect(findPivots(bars, 2).some((p) => p.index === 3)).toBe(false);
  });

  it("menggabungkan titik balik yang berjarak kurang dari 1,5%", () => {
    const zones = clusterPivots([
      { index: 1, date: "2026-01-02", price: 1000, type: "low" },
      { index: 5, date: "2026-01-06", price: 1010, type: "low" },
      { index: 9, date: "2026-01-10", price: 1200, type: "high" },
    ]);
    expect(zones).toHaveLength(2);
    expect(zones[0]).toMatchObject({ low: 1000, high: 1010, touches: 2, lastDate: "2026-01-06" });
    expect(zones[0].price).toBe(1005);
  });
});

describe("computeLevels", () => {
  it("mengurutkan dari harga tertinggi dan menghitung jarak dari harga acuan", () => {
    const bars = mk(
      Array.from({ length: 260 }, (_, i): [number, number, number] => {
        const c = 1000 + Math.sin(i / 8) * 100;
        return [c + 10, c - 10, c];
      }),
    );
    const ref = bars.at(-1)!.close;
    const levels = computeLevels(bars, ref);
    expect(levels.length).toBeGreaterThan(5);
    for (let i = 1; i < levels.length; i++) expect(levels[i - 1].price).toBeGreaterThanOrEqual(levels[i].price);
    const high = levels.find((l) => l.kind === "high52")!;
    expect(high.distancePct).toBeCloseTo((high.price / ref - 1) * 100, 10);
    expect(levels.some((l) => l.kind === "swingHigh" && (l.touches ?? 0) >= 2)).toBe(true);
  });
});

describe("fraksi harga BEI", () => {
  it("memakai kelipatan sesuai rentang harga", () => {
    expect(tickSize(150)).toBe(1);
    expect(tickSize(250)).toBe(2);
    expect(tickSize(1500)).toBe(5);
    expect(tickSize(2500)).toBe(10);
    expect(tickSize(5975)).toBe(25);
    expect(onTick(5975)).toBe(true);
    expect(onTick(5980)).toBe(false);
    expect(onTick(252)).toBe(true);
    expect(onTick(253)).toBe(false);
  });
});

describe("computePlan", () => {
  const base = { capital: 10_000_000, riskPct: 2, buyFeePct: 0, sellFeePct: 0 };

  it("membatasi lot dengan risiko maksimal dari modal", () => {
    // Rugi per lot = (1.000 − 900) × 100 = 10.000. Risiko 2% × 10 juta = 200.000 → 20 lot.
    const r = computePlan({ ...base, entry: 1000, stop: 900, target: 1300 });
    expect(r.lots).toBe(20);
    expect(r.limitedByCapital).toBe(false);
    expect(r.lossAtStop).toBe(200_000);
    expect(r.gainAtTarget).toBe(600_000);
    expect(r.rewardRisk).toBe(3);
    expect(r.stopDistancePct).toBeCloseTo(-10, 10);
  });

  it("membatasi lot dengan modal kalau batas rugi sangat dekat", () => {
    // Modal cukup untuk 100 lot di 1.000. Risiko 1 rupiah per lembar tidak membatasi.
    const r = computePlan({ ...base, entry: 1000, stop: 999, target: null });
    expect(r.lots).toBe(100);
    expect(r.limitedByCapital).toBe(true);
    expect(r.gainAtTarget).toBeNull();
  });

  it("memasukkan biaya beli dan jual ke rugi", () => {
    const r = computePlan({ ...base, buyFeePct: 0.15, sellFeePct: 0.25, entry: 1000, stop: 900, target: null });
    // Biaya per lot 100.150, hasil jual di stop 89.775, rugi per lot 10.375.
    expect(r.lossAtStopPct).toBeCloseTo((10_375 / 100_150) * 100, 8);
    expect(r.lots).toBe(Math.floor(200_000 / 10_375));
  });
});

describe("moveFrequency", () => {
  it("menghitung persen hari yang harganya sempat menyentuh batas dalam jendela pengamatan", () => {
    // 6 bar, jendela 2 hari, riwayat 4 hari: hari 0..3 diamati.
    const bars = mk([
      [101, 99, 100],
      [101, 89, 100], // turun 11% dari hari 0
      [101, 99, 100],
      [111, 99, 100], // naik 11% dari hari 1 dan 2
      [101, 99, 100],
      [101, 99, 100],
    ]);
    const f = moveFrequency(bars, 10, 10, 4, 2);
    expect(f.days).toBe(4);
    expect(f.hitDownPct).toBe(25); // hanya hari 0
    expect(f.hitUpPct).toBe(50); // hari 1 dan 2
  });
});
