import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { runBacktest } from "@/lib/backtest/engine";
import { addYears, BACKTEST_DEFAULTS } from "@/lib/backtest/schema";
import { sma } from "@/lib/indicators";
import { getChartBars, getStock, PRICES_TAG } from "./queries";

export const LANDING_TICKER = "BBCA";

/**
 * Cuplikan nyata untuk landing page: snapshot, grafik 1 tahun dengan SMA 50,
 * dan backtest MA Cross 20/50 tiga tahun terakhir. Semua dari database, bukan angka karangan.
 */
export async function getLandingExample() {
  "use cache";
  cacheLife("hours");
  cacheTag(PRICES_TAG);

  const stock = await getStock(LANDING_TICKER);
  if (!stock?.snapshot) return null;
  const bars = await getChartBars(LANDING_TICKER, stock.snapshot.date);
  if (bars.length < 300) return null;

  const closes = bars.map((b) => b.close);
  const sma50 = sma(closes, 50);
  const last252 = closes.length - 252;

  const startDate = addYears(stock.snapshot.date, -3);
  const startIndex = bars.findIndex((b) => b.date >= startDate);
  const { fast, slow } = BACKTEST_DEFAULTS.maCross;
  const backtest =
    startIndex > 0 && startIndex < bars.length - 1
      ? runBacktest({
          bars,
          startIndex,
          strategy: { type: "ma_cross", fast, slow },
          capital: BACKTEST_DEFAULTS.capital,
          buyFeePct: BACKTEST_DEFAULTS.buyFeePct,
          sellFeePct: BACKTEST_DEFAULTS.sellFeePct,
        })
      : null;

  return {
    stock: { ticker: stock.ticker, name: stock.name, sector: stock.sector },
    snapshot: stock.snapshot,
    year: { closes: closes.slice(last252), sma50: sma50.slice(last252) },
    backtest: backtest && {
      fast,
      slow,
      startDate: bars[startIndex].date,
      endDate: bars[bars.length - 1].date,
      totalReturnPct: backtest.totalReturnPct,
      buyAndHoldReturnPct: backtest.buyAndHoldReturnPct,
      tradeCount: backtest.tradeCount,
      maxDrawdownPct: backtest.maxDrawdownPct,
    },
  };
}
