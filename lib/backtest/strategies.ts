import { rsi, sma } from "@/lib/indicators";
import type { Strategy } from "./types";

export type Signal = "buy" | "sell" | null;

/**
 * Mengembalikan fungsi sinyal untuk hari ke-t berdasarkan harga penutupan sampai hari ke-t.
 * `holding` = apakah sedang punya posisi saat keputusan diambil.
 */
export function createSignal(strategy: Strategy, closes: readonly number[]) {
  if (strategy.type === "ma_cross") {
    const fast = sma(closes, strategy.fast);
    const slow = sma(closes, strategy.slow);
    return (t: number, holding: boolean): Signal => {
      if (t < 1) return null;
      const f0 = fast[t - 1];
      const s0 = slow[t - 1];
      const f1 = fast[t];
      const s1 = slow[t];
      if (f0 === null || s0 === null || f1 === null || s1 === null) return null;
      if (!holding && f0 <= s0 && f1 > s1) return "buy";
      if (holding && f0 >= s0 && f1 < s1) return "sell";
      return null;
    };
  }

  const values = rsi(closes, strategy.period);
  return (t: number, holding: boolean): Signal => {
    const v = values[t];
    if (v === null) return null;
    if (!holding && v < strategy.buyBelow) return "buy";
    if (holding && v > strategy.sellAbove) return "sell";
    return null;
  };
}
