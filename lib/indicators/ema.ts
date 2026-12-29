import { assertPeriod, type Series } from "./sma";

/**
 * EMA dengan k = 2 / (n + 1). Nilai awal = SMA dari n nilai pertama yang tidak null.
 * Input boleh diawali `null` (dipakai untuk garis sinyal MACD).
 */
export function ema(values: readonly (number | null)[], period: number): Series {
  assertPeriod(period);
  const out: Series = new Array(values.length).fill(null);
  const start = values.findIndex((v) => v !== null);
  if (start === -1) return out;

  const seedEnd = start + period - 1;
  if (seedEnd >= values.length) return out;

  let sum = 0;
  for (let i = start; i <= seedEnd; i++) sum += values[i] as number;
  let prev = sum / period;
  out[seedEnd] = prev;

  const k = 2 / (period + 1);
  for (let i = seedEnd + 1; i < values.length; i++) {
    const v = values[i];
    if (v === null) throw new Error("EMA tidak menerima null setelah data dimulai");
    prev = v * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}
