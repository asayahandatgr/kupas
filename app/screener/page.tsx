import type { Metadata } from "next";
import { Suspense } from "react";
import { DataDate } from "@/components/data-date";
import { Screener } from "@/components/screener/screener";
import { getScreenerData } from "@/lib/data/queries-extra";
import type { ScreenerRow } from "@/lib/screener";

export const metadata: Metadata = {
  title: "Screener saham",
  description: "Saring saham BEI berdasarkan harga, RSI, rata-rata bergerak, nilai transaksi, PER, PBV, dividen, dan ROE.",
};

export default function ScreenerPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <h1 className="text-3xl sm:text-4xl">Screener saham</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Saring saham BEI dengan kriteria angka. Hasilnya daftar saham yang memenuhi kriteria, bukan saran untuk membeli.
      </p>
      <Suspense fallback={<p role="status" className="mt-8 text-ink-soft">Memuat data semua saham…</p>}>
        <ScreenerLoader />
      </Suspense>
    </div>
  );
}

async function ScreenerLoader() {
  const { stocks, dataDate } = await getScreenerData();
  const rows: ScreenerRow[] = stocks
    .filter((s) => s.snapshot)
    .map((s) => {
      const n = s.snapshot!;
      const f = s.fundamentals;
      const pct = (ref: number | null) => (ref ? (n.close / ref - 1) * 100 : null);
      const lastIncome = f?.net_income.at(-1);
      return {
        ticker: s.ticker,
        name: s.name,
        sector: s.sector,
        isLq45: s.is_lq45,
        close: n.close,
        change1d: n.change_1d_pct,
        change1m: n.change_1m_pct,
        change1y: n.change_1y_pct,
        rsi14: n.rsi14,
        value20: n.volume_avg20 !== null ? n.volume_avg20 * n.close : null,
        vsSma50: pct(n.sma50),
        vsSma200: pct(n.sma200),
        fromHigh52: pct(n.high_52w),
        pe: f?.pe ?? null,
        pbv: f?.pbv ?? null,
        dividendYield: f?.dividend_yield ?? null,
        roe: f?.roe ?? null,
        profitable: lastIncome ? lastIncome.value > 0 : null,
      };
    });
  const sectors = [...new Set(rows.map((r) => r.sector))].sort((a, b) => a.localeCompare(b, "id"));
  return (
    <>
      <div className="mt-3">
        <DataDate date={dataDate} />
        <p className="mt-1 text-sm text-ink-soft">Data fundamental dari Yahoo Finance, diperbarui setiap pekan.</p>
      </div>
      <div className="mt-8">
        <Screener rows={rows} sectors={sectors} />
      </div>
    </>
  );
}
