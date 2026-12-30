/** Baris dan filter screener. Fungsi murni, dipakai di browser dan diuji di tests/screener.test.ts. */

export type ScreenerRow = {
  ticker: string;
  name: string;
  sector: string;
  isLq45: boolean;
  close: number;
  change1d: number | null;
  change1m: number | null;
  change1y: number | null;
  rsi14: number | null;
  value20: number | null; // rata-rata nilai transaksi 20 hari (Rp)
  vsSma50: number | null; // % harga di atas (+) atau di bawah (-) SMA 50
  vsSma200: number | null;
  fromHigh52: number | null; // % dari tertinggi 52 minggu (0 atau negatif)
  pe: number | null;
  pbv: number | null;
  dividendYield: number | null;
  roe: number | null;
  profitable: boolean | null; // laba bersih tahun terakhir positif
};

export type Range = { min?: number; max?: number };
export type Side = "any" | "above" | "below";

export type ScreenerFilter = {
  sector?: string;
  lq45Only?: boolean;
  minValue20?: number; // Rp
  close?: Range;
  change1d?: Range;
  change1m?: Range;
  change1y?: Range;
  rsi14?: Range;
  sma50?: Side;
  sma200?: Side;
  maxFromHigh52?: number; // contoh 10 = paling jauh 10% di bawah tertinggi 52 minggu
  pe?: Range;
  pbv?: Range;
  minDividendYield?: number;
  minRoe?: number;
  profitableOnly?: boolean;
};

function inRange(v: number | null, r?: Range): boolean {
  if (!r || (r.min === undefined && r.max === undefined)) return true;
  if (v === null) return false; // kalau ada syarat angka, data kosong tidak lolos
  if (r.min !== undefined && v < r.min) return false;
  if (r.max !== undefined && v > r.max) return false;
  return true;
}

function sideOk(v: number | null, side?: Side): boolean {
  if (!side || side === "any") return true;
  if (v === null) return false;
  return side === "above" ? v > 0 : v < 0;
}

export function matches(row: ScreenerRow, f: ScreenerFilter): boolean {
  if (f.sector && row.sector !== f.sector) return false;
  if (f.lq45Only && !row.isLq45) return false;
  if (f.minValue20 !== undefined && (row.value20 === null || row.value20 < f.minValue20)) return false;
  if (!inRange(row.close, f.close)) return false;
  if (!inRange(row.change1d, f.change1d)) return false;
  if (!inRange(row.change1m, f.change1m)) return false;
  if (!inRange(row.change1y, f.change1y)) return false;
  if (!inRange(row.rsi14, f.rsi14)) return false;
  if (!sideOk(row.vsSma50, f.sma50)) return false;
  if (!sideOk(row.vsSma200, f.sma200)) return false;
  if (f.maxFromHigh52 !== undefined && (row.fromHigh52 === null || -row.fromHigh52 > f.maxFromHigh52)) return false;
  // PER/PBV negatif atau kosong berarti rugi atau ekuitas negatif, jadi tidak lolos syarat PER/PBV.
  if (!inRange(row.pe !== null && row.pe > 0 ? row.pe : null, f.pe)) return false;
  if (!inRange(row.pbv !== null && row.pbv > 0 ? row.pbv : null, f.pbv)) return false;
  if (f.minDividendYield !== undefined && (row.dividendYield === null || row.dividendYield < f.minDividendYield)) return false;
  if (f.minRoe !== undefined && (row.roe === null || row.roe < f.minRoe)) return false;
  if (f.profitableOnly && row.profitable !== true) return false;
  return true;
}

export function countActive(f: ScreenerFilter): number {
  let n = 0;
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === "" || v === false || v === "any") continue;
    if (typeof v === "object" && v !== null && (v as Range).min === undefined && (v as Range).max === undefined) continue;
    if (k) n++;
  }
  return n;
}

/** Contoh filter untuk belajar. Ini kriteria, bukan daftar saham yang disarankan. */
export const SCREENER_EXAMPLES: { label: string; note: string; filter: ScreenerFilter }[] = [
  {
    label: "Dividend yield di atas 5% dan laba positif",
    note: "Mencari perusahaan yang membagi dividen besar dibanding harganya dan masih untung.",
    filter: { minDividendYield: 5, profitableOnly: true, minValue20: 1_000_000_000 },
  },
  {
    label: "RSI di bawah 30",
    note: "Harga sudah banyak turun dalam 14 hari terakhir (jenuh jual). Belum tentu akan naik.",
    filter: { rsi14: { max: 30 }, minValue20: 1_000_000_000 },
  },
  {
    label: "Di atas SMA 200 dan ramai",
    note: "Harga di atas rata-rata 200 hari dan nilai transaksi minimal Rp10 miliar per hari.",
    filter: { sma200: "above", minValue20: 10_000_000_000 },
  },
  {
    label: "PBV di bawah 1 dengan laba positif",
    note: "Harga di bawah nilai buku perusahaan yang masih untung. Bisa murah, bisa juga ada alasannya.",
    filter: { pbv: { max: 1 }, profitableOnly: true, minValue20: 1_000_000_000 },
  },
];
