import { formatNumber } from "@/lib/format";
import type { Strategy } from "./types";

export function strategyLabel(s: Strategy): string {
  return s.type === "ma_cross"
    ? `MA Cross ${s.fast}/${s.slow}`
    : `RSI ${s.period} (beli < ${formatNumber(s.buyBelow)}, jual > ${formatNumber(s.sellAbove)})`;
}

export function strategyRule(s: Strategy): string {
  return s.type === "ma_cross"
    ? `Beli saat rata-rata ${s.fast} hari memotong ke atas rata-rata ${s.slow} hari, jual saat memotong ke bawah.`
    : `Beli saat RSI ${s.period} di bawah ${formatNumber(s.buyBelow)}, jual saat RSI di atas ${formatNumber(s.sellAbove)}.`;
}
