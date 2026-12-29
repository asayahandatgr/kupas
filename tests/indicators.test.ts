import { describe, expect, it } from "vitest";
import { bollinger, ema, macd, rsi, sma } from "@/lib/indicators";

const round = (v: number | null, d = 2) => (v === null ? null : Number(v.toFixed(d)));

describe("sma", () => {
  it("menghitung rata-rata n hari dan null sampai data cukup", () => {
    expect(sma([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
  });

  it("panjang output sama dengan input", () => {
    expect(sma([1, 2], 5)).toEqual([null, null]);
  });
});

describe("ema", () => {
  it("nilai awal = SMA, lalu k = 2/(n+1)", () => {
    // n = 3, k = 0,5. Seed = (1+2+3)/3 = 2. Berikutnya 4*0,5 + 2*0,5 = 3, dst.
    const out = ema([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3);
    expect(out.slice(0, 2)).toEqual([null, null]);
    expect(out.slice(2)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("melewati null di awal input", () => {
    expect(ema([null, null, 2, 4, 6], 2)).toEqual([null, null, null, 3, 5]);
  });
});

describe("rsi (Wilder)", () => {
  // Data contoh RSI 14 dari StockCharts ChartSchool. Tabel StockCharts menulis 70,53 karena
  // rata-ratanya dibulatkan. Hitungan manual presisi penuh untuk nilai pertama:
  // avgGain = 3,34 / 14 = 0,238571, avgLoss = 1,40 / 14 = 0,1, RSI = 100 − 100 / (1 + 2,38571) = 70,46.
  const closes = [
    44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.0,
    46.03, 46.41, 46.22, 45.64,
  ];

  it("cocok dengan nilai acuan", () => {
    const out = rsi(closes, 14);
    expect(out.slice(0, 14).every((v) => v === null)).toBe(true);
    expect(out.slice(14).map((v) => round(v))).toEqual([70.46, 66.25, 66.48, 69.35, 66.29, 57.92]);
  });

  it("bernilai 100 kalau tidak pernah turun", () => {
    const out = rsi([1, 2, 3, 4, 5, 6], 3);
    expect(out[3]).toBe(100);
    expect(out[5]).toBe(100);
  });
});

describe("bollinger", () => {
  it("memakai standar deviasi populasi", () => {
    // Rata-rata 5, deviasi populasi 2.
    const { middle, upper, lower } = bollinger([2, 4, 4, 4, 5, 5, 7, 9], 8, 2);
    expect(middle[7]).toBe(5);
    expect(upper[7]).toBe(9);
    expect(lower[7]).toBe(1);
    expect(upper[6]).toBeNull();
  });
});

describe("macd", () => {
  const closes = Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i / 3) * 5 + i * 0.4);

  it("MACD = EMA12 − EMA26, sinyal mulai di indeks 33", () => {
    const { macd: line, signal, histogram } = macd(closes);
    const e12 = ema(closes, 12);
    const e26 = ema(closes, 26);
    expect(line[24]).toBeNull();
    expect(line[25]).toBeCloseTo((e12[25] as number) - (e26[25] as number), 10);
    expect(signal[32]).toBeNull();
    expect(signal[33]).not.toBeNull();
    expect(histogram[59]).toBeCloseTo((line[59] as number) - (signal[59] as number), 10);
  });

  it("nol untuk harga konstan", () => {
    const { macd: line, signal } = macd(new Array(40).fill(50));
    expect(line[39]).toBe(0);
    expect(signal[39]).toBe(0);
  });
});
