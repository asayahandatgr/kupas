import { ema } from "./ema";
import type { Series } from "./sma";

export type MacdResult = { macd: Series; signal: Series; histogram: Series };

/** MACD = EMA(fast) − EMA(slow). Sinyal = EMA(signal) dari MACD. Histogram = MACD − sinyal. */
export function macd(closes: readonly number[], fast = 12, slow = 26, signalPeriod = 9): MacdResult {
  const fastEma = ema(closes, fast);
  const slowEma = ema(closes, slow);
  const line: Series = closes.map((_, i) => {
    const f = fastEma[i];
    const s = slowEma[i];
    return f === null || s === null ? null : f - s;
  });
  const signal = ema(line, signalPeriod);
  const histogram: Series = line.map((m, i) => {
    const s = signal[i];
    return m === null || s === null ? null : m - s;
  });
  return { macd: line, signal, histogram };
}
