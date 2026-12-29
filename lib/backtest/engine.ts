import { cagrPct, maxDrawdownPct, returnPct } from "./metrics";
import { createSignal } from "./strategies";
import type { BacktestInput, BacktestResult, EquityPoint, Trade } from "./types";

export const SHARES_PER_LOT = 100;

export function lotsAffordable(cash: number, price: number, buyFeePct: number): number {
  return Math.floor(cash / (price * SHARES_PER_LOT * (1 + buyFeePct / 100)));
}

/**
 * Simulasi satu posisi (masuk semua atau keluar semua), tanpa short selling.
 * Sinyal dari close hari ke-t, eksekusi di open hari ke-t+1.
 */
export function runBacktest(input: BacktestInput): BacktestResult {
  const { bars, startIndex, strategy, capital, buyFeePct, sellFeePct } = input;
  const last = bars.length - 1;
  if (startIndex < 0 || startIndex >= last) {
    throw new RangeError("Periode backtest butuh minimal 2 hari bursa");
  }

  const buyFee = buyFeePct / 100;
  const sellFee = sellFeePct / 100;
  const signalAt = createSignal(
    strategy,
    bars.map((b) => b.close),
  );

  // Pembanding beli lalu simpan: beli di open hari pertama, jual di close hari terakhir.
  const bhLots = lotsAffordable(capital, bars[startIndex].open, buyFeePct);
  const bhCost = bhLots * SHARES_PER_LOT * bars[startIndex].open;
  const bhCash = capital - bhCost * (1 + buyFee);

  let cash = capital;
  let lots = 0;
  let entry: { date: string; price: number; cost: number } | null = null;
  let pending: "buy" | "sell" | null = null;
  const trades: Trade[] = [];
  const equityCurve: EquityPoint[] = [];

  for (let t = startIndex; t <= last; t++) {
    const bar = bars[t];

    if (pending === "buy") {
      const n = lotsAffordable(cash, bar.open, buyFeePct);
      if (n >= 1) {
        const cost = n * SHARES_PER_LOT * bar.open;
        const total = cost * (1 + buyFee);
        cash -= total;
        lots = n;
        entry = { date: bar.date, price: bar.open, cost: total };
      }
    } else if (pending === "sell" && entry) {
      cash += closePosition(bar.date, bar.open, false);
    }
    pending = null;

    if (t < last) {
      const signal = signalAt(t, lots > 0);
      if (signal) pending = signal;
    }

    equityCurve.push({
      date: bar.date,
      value: cash + lots * SHARES_PER_LOT * bar.close,
      buyAndHold: bhCash + bhLots * SHARES_PER_LOT * bar.close,
    });
  }

  const lastBar = bars[last];
  if (entry) cash += closePosition(lastBar.date, lastBar.close, true);

  const bhFinal = bhCash + bhLots * SHARES_PER_LOT * lastBar.close * (1 - sellFee);
  const finalValue = cash;
  const lastPoint = equityCurve[equityCurve.length - 1];
  lastPoint.value = finalValue;
  lastPoint.buyAndHold = bhFinal;

  const wins = trades.filter((tr) => tr.returnPct > 0).length;

  return {
    finalValue,
    totalReturnPct: returnPct(capital, finalValue),
    cagrPct: cagrPct(capital, finalValue, bars[startIndex].date, lastBar.date),
    maxDrawdownPct: maxDrawdownPct(equityCurve.map((p) => p.value)),
    tradeCount: trades.length,
    winRatePct: trades.length === 0 ? null : (wins / trades.length) * 100,
    buyAndHoldReturnPct: returnPct(capital, bhFinal),
    equityCurve,
    trades,
  };

  function closePosition(date: string, price: number, closedAtEnd: boolean): number {
    const gross = lots * SHARES_PER_LOT * price;
    const net = gross * (1 - sellFee);
    const opened = entry!;
    trades.push({
      entryDate: opened.date,
      entryPrice: opened.price,
      exitDate: date,
      exitPrice: price,
      lots,
      returnPct: returnPct(opened.cost, net),
      closedAtEnd,
    });
    lots = 0;
    entry = null;
    return net;
  }
}
