import type { Bar } from "@/lib/backtest/types";
import { bollinger, sma } from "@/lib/indicators";

/**
 * Peta level harga: angka objektif dari data harga yang sering diperhatikan pelaku pasar.
 * Ini bukan rekomendasi area beli atau jual. Rumusnya ditulis terbuka di halaman /tentang.
 */

export type LevelKind =
  | "high52"
  | "low52"
  | "sma20"
  | "sma50"
  | "sma200"
  | "bbUpper"
  | "bbLower"
  | "swingHigh"
  | "swingLow";

export type PriceLevel = {
  kind: LevelKind;
  /** Harga tengah level. Untuk zona, rata-rata titik balik di dalamnya. */
  price: number;
  /** Batas zona (sama dengan `price` untuk level tunggal). */
  low: number;
  high: number;
  /** Jumlah titik balik di zona ini (hanya untuk swing). */
  touches?: number;
  /** Tanggal titik balik terakhir di zona ini (hanya untuk swing). */
  lastDate?: string;
  /** Persen jarak dari harga acuan. Positif = di atas harga acuan. */
  distancePct: number;
};

export const SWING_LOOKBACK = 252; // 1 tahun bursa
export const SWING_WINDOW = 5; // titik balik = tertinggi/terendah di antara 5 hari sebelum dan sesudahnya
export const ZONE_TOLERANCE = 0.015; // titik balik yang berjarak kurang dari 1,5% digabung jadi satu zona
const ZONES_PER_SIDE = 3;

export type Pivot = { index: number; date: string; price: number; type: "high" | "low" };

/** Titik balik: high tertinggi atau low terendah di antara `window` bar di kiri dan kanannya. */
export function findPivots(bars: readonly Bar[], window = SWING_WINDOW): Pivot[] {
  const out: Pivot[] = [];
  for (let i = window; i < bars.length - window; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - window; j <= i + window; j++) {
      if (j === i) continue;
      if (bars[j].high >= bars[i].high && (j < i || bars[j].high > bars[i].high)) isHigh = false;
      if (bars[j].low <= bars[i].low && (j < i || bars[j].low < bars[i].low)) isLow = false;
      if (!isHigh && !isLow) break;
    }
    if (isHigh) out.push({ index: i, date: bars[i].date, price: bars[i].high, type: "high" });
    if (isLow) out.push({ index: i, date: bars[i].date, price: bars[i].low, type: "low" });
  }
  return out;
}

export type Zone = { low: number; high: number; price: number; touches: number; lastDate: string };

/** Gabungkan titik balik yang harganya berdekatan menjadi zona. */
export function clusterPivots(pivots: readonly Pivot[], tolerance = ZONE_TOLERANCE): Zone[] {
  const sorted = [...pivots].sort((a, b) => a.price - b.price);
  const zones: { members: Pivot[] }[] = [];
  for (const p of sorted) {
    const current = zones[zones.length - 1];
    if (current) {
      const mean = current.members.reduce((s, m) => s + m.price, 0) / current.members.length;
      if (Math.abs(p.price / mean - 1) <= tolerance) {
        current.members.push(p);
        continue;
      }
    }
    zones.push({ members: [p] });
  }
  return zones.map(({ members }) => ({
    low: Math.min(...members.map((m) => m.price)),
    high: Math.max(...members.map((m) => m.price)),
    price: members.reduce((s, m) => s + m.price, 0) / members.length,
    touches: members.length,
    lastDate: members.reduce((d, m) => (m.date > d ? m.date : d), members[0].date),
  }));
}

const pct = (price: number, ref: number) => (price / ref - 1) * 100;

/**
 * Hitung semua level untuk harga acuan `ref` (biasanya harga penutupan terakhir).
 * Hasil diurutkan dari harga tertinggi ke terendah.
 */
export function computeLevels(bars: readonly Bar[], ref = bars.at(-1)?.close ?? 0): PriceLevel[] {
  if (bars.length === 0 || !ref) return [];
  const closes = bars.map((b) => b.close);
  const last = bars.length - 1;
  const levels: PriceLevel[] = [];
  const single = (kind: LevelKind, price: number | null) => {
    if (price === null || !Number.isFinite(price)) return;
    levels.push({ kind, price, low: price, high: price, distancePct: pct(price, ref) });
  };

  const year = bars.slice(Math.max(0, bars.length - SWING_LOOKBACK));
  if (bars.length >= SWING_LOOKBACK) {
    single("high52", Math.max(...year.map((b) => b.high)));
    single("low52", Math.min(...year.map((b) => b.low)));
  }
  single("sma20", sma(closes, 20)[last]);
  single("sma50", sma(closes, 50)[last]);
  single("sma200", sma(closes, 200)[last]);
  const bb = bollinger(closes, 20, 2);
  single("bbUpper", bb.upper[last]);
  single("bbLower", bb.lower[last]);

  const zones = clusterPivots(findPivots(year));
  const rank = (a: Zone, b: Zone) => b.touches - a.touches || Math.abs(a.price - ref) - Math.abs(b.price - ref);
  const above = zones.filter((z) => z.price > ref).sort(rank).slice(0, ZONES_PER_SIDE);
  const below = zones.filter((z) => z.price <= ref).sort(rank).slice(0, ZONES_PER_SIDE);
  for (const z of above) levels.push({ kind: "swingHigh", ...z, distancePct: pct(z.price, ref) });
  for (const z of below) levels.push({ kind: "swingLow", ...z, distancePct: pct(z.price, ref) });

  return levels.sort((a, b) => b.price - a.price);
}

export const LEVEL_LABELS: Record<LevelKind, string> = {
  high52: "Tertinggi 52 minggu",
  low52: "Terendah 52 minggu",
  sma20: "Rata-rata 20 hari (SMA 20)",
  sma50: "Rata-rata 50 hari (SMA 50)",
  sma200: "Rata-rata 200 hari (SMA 200)",
  bbUpper: "Pita atas Bollinger",
  bbLower: "Pita bawah Bollinger",
  swingHigh: "Area harga pernah tertahan",
  swingLow: "Area harga pernah memantul",
};

/** Penjelasan singkat cara pelaku pasar biasa membaca level ini. Edukasi, bukan saran. */
export function levelNote(l: PriceLevel): string {
  switch (l.kind) {
    case "high52":
      return "Harga tertinggi dalam setahun. Banyak orang memperhatikan apakah harga mampu melewatinya.";
    case "low52":
      return "Harga terendah dalam setahun. Sering dipakai sebagai patokan seberapa dalam harga pernah turun.";
    case "sma20":
      return "Gambaran arah harga jangka pendek, sekitar satu bulan bursa.";
    case "sma50":
      return "Gambaran arah harga jangka menengah, sekitar dua setengah bulan bursa.";
    case "sma200":
      return "Gambaran arah harga jangka panjang. Harga di atas garis ini sering dibaca sebagai tren naik panjang.";
    case "bbUpper":
      return "Batas atas gerak harga yang wajar dalam 20 hari terakhir. Harga di dekatnya berarti sedang tinggi dibanding biasanya.";
    case "bbLower":
      return "Batas bawah gerak harga yang wajar dalam 20 hari terakhir. Harga di dekatnya berarti sedang rendah dibanding biasanya.";
    case "swingHigh":
      return `Dalam setahun terakhir, kenaikan harga berhenti dan berbalik turun di area ini ${l.touches} kali (biasa disebut resistance).`;
    case "swingLow":
      return `Dalam setahun terakhir, penurunan harga berhenti dan berbalik naik di area ini ${l.touches} kali (biasa disebut support).`;
  }
}
