import { assertPeriod, sma, type Series } from "./sma";

export type BollingerResult = { middle: Series; upper: Series; lower: Series };

/** Tengah = SMA(n). Atas/bawah = tengah ± k × standar deviasi populasi n hari. */
export function bollinger(closes: readonly number[], period = 20, multiplier = 2): BollingerResult {
  assertPeriod(period);
  const middle = sma(closes, period);
  const upper: Series = new Array(closes.length).fill(null);
  const lower: Series = new Array(closes.length).fill(null);

  for (let i = period - 1; i < closes.length; i++) {
    const mean = middle[i] as number;
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) sq += (closes[j] - mean) ** 2;
    const sd = Math.sqrt(sq / period);
    upper[i] = mean + multiplier * sd;
    lower[i] = mean - multiplier * sd;
  }
  return { middle, upper, lower };
}
