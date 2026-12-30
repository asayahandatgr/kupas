import type { Bar } from "@/lib/backtest/types";

/**
 * Kalkulator rencana trading. Semua angka harga datang dari pengguna.
 * Kupas hanya menghitung risiko, jumlah lot, dan seberapa sering pergerakan sebesar itu terjadi di masa lalu.
 */

export const SHARES_PER_LOT = 100;
export const HISTORY_DAYS = 252; // 1 tahun bursa
export const HOLD_DAYS = 20; // jendela pengamatan setelah membeli

/** Fraksi harga (kelipatan harga) saham di BEI. */
export function tickSize(price: number): number {
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

export function onTick(price: number): boolean {
  return Number.isInteger(price) && price % tickSize(price) === 0;
}

export type PlanInput = {
  entry: number;
  stop: number | null;
  target: number | null;
  capital: number;
  /** Persen modal yang siap hilang kalau batas rugi tersentuh, contoh 2 untuk 2%. */
  riskPct: number;
  buyFeePct: number;
  sellFeePct: number;
};

export type PlanResult = {
  lots: number;
  /** Lot dibatasi modal, bukan oleh batas risiko. */
  limitedByCapital: boolean;
  buyCost: number;
  lossAtStop: number | null;
  lossAtStopPct: number | null;
  gainAtTarget: number | null;
  gainAtTargetPct: number | null;
  rewardRisk: number | null;
  stopDistancePct: number | null;
  targetDistancePct: number | null;
};

export function computePlan(p: PlanInput): PlanResult {
  const buyFee = p.buyFeePct / 100;
  const sellFee = p.sellFeePct / 100;
  const costPerLot = p.entry * SHARES_PER_LOT * (1 + buyFee);
  const maxByCapital = Math.floor(p.capital / costPerLot);

  // Rugi per lot kalau beli di entry lalu jual di stop, termasuk biaya.
  const lossPerLot = p.stop !== null ? costPerLot - p.stop * SHARES_PER_LOT * (1 - sellFee) : null;
  const maxByRisk = lossPerLot && lossPerLot > 0 ? Math.floor((p.capital * (p.riskPct / 100)) / lossPerLot) : Infinity;
  const lots = Math.max(0, Math.min(maxByCapital, maxByRisk));
  const buyCost = lots * costPerLot;

  const lossAtStop = lossPerLot !== null ? lots * lossPerLot : null;
  const gainPerLot = p.target !== null ? p.target * SHARES_PER_LOT * (1 - sellFee) - costPerLot : null;
  const gainAtTarget = gainPerLot !== null ? lots * gainPerLot : null;

  return {
    lots,
    limitedByCapital: maxByCapital <= maxByRisk,
    buyCost,
    lossAtStop,
    lossAtStopPct: lossPerLot !== null ? (lossPerLot / costPerLot) * 100 : null,
    gainAtTarget,
    gainAtTargetPct: gainPerLot !== null ? (gainPerLot / costPerLot) * 100 : null,
    rewardRisk: lossPerLot && gainPerLot !== null && lossPerLot > 0 ? gainPerLot / lossPerLot : null,
    stopDistancePct: p.stop !== null ? (p.stop / p.entry - 1) * 100 : null,
    targetDistancePct: p.target !== null ? (p.target / p.entry - 1) * 100 : null,
  };
}

export type MoveFrequency = {
  /** Jumlah hari yang diamati. */
  days: number;
  /** Persen hari di mana harga sempat turun sedalam `downPct` dalam HOLD_DAYS hari berikutnya. */
  hitDownPct: number | null;
  /** Persen hari di mana harga sempat naik setinggi `upPct` dalam HOLD_DAYS hari berikutnya. */
  hitUpPct: number | null;
};

/**
 * Untuk setiap hari dalam 1 tahun terakhir: kalau membeli di harga penutupan hari itu,
 * apakah dalam 20 hari bursa berikutnya harga sempat turun sedalam batas rugi, atau naik setinggi target?
 * Ini statistik masa lalu, bukan peluang ke depan.
 */
export function moveFrequency(
  bars: readonly Bar[],
  downPct: number | null,
  upPct: number | null,
  history = HISTORY_DAYS,
  hold = HOLD_DAYS,
): MoveFrequency {
  const end = bars.length - hold; // hari terakhir yang masih punya 20 hari sesudahnya
  const start = Math.max(0, end - history);
  let days = 0;
  let down = 0;
  let up = 0;
  for (let d = start; d < end; d++) {
    const base = bars[d].close;
    let minLow = Infinity;
    let maxHigh = -Infinity;
    for (let k = d + 1; k <= d + hold; k++) {
      if (bars[k].low < minLow) minLow = bars[k].low;
      if (bars[k].high > maxHigh) maxHigh = bars[k].high;
    }
    days++;
    if (downPct !== null && minLow <= base * (1 - downPct / 100)) down++;
    if (upPct !== null && maxHigh >= base * (1 + upPct / 100)) up++;
  }
  return {
    days,
    hitDownPct: days && downPct !== null ? (down / days) * 100 : null,
    hitUpPct: days && upPct !== null ? (up / days) * 100 : null,
  };
}
