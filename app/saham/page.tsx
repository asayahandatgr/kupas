import type { Metadata } from "next";
import { Suspense } from "react";
import { DataDate } from "@/components/data-date";
import { StockTable, type StockRow } from "@/components/stock/stock-table";
import { getLq45List } from "@/lib/data/queries";
import { TableSkeleton } from "./table-skeleton";

export const metadata: Metadata = {
  title: "Daftar saham LQ45",
  description: "Harga terakhir, perubahan harian, grafik 1 bulan, dan RSI untuk 45 saham LQ45.",
};

export default function SahamPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <h1 className="text-3xl sm:text-4xl">Saham LQ45</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        45 saham paling likuid di Bursa Efek Indonesia. Pilih kode saham untuk melihat grafik, indikator, dan
        penjelasannya.
      </p>
      <Suspense fallback={<TableSkeleton />}>
        <StockList />
      </Suspense>
    </div>
  );
}

async function StockList() {
  const { stocks, dataDate } = await getLq45List();
  const rows: StockRow[] = stocks.map((s) => ({
    ticker: s.ticker,
    name: s.name,
    sector: s.sector,
    close: s.snapshot?.close ?? null,
    change1d: s.snapshot?.change_1d_pct ?? null,
    rsi14: s.snapshot?.rsi14 ?? null,
    sparkline: s.snapshot?.sparkline ?? [],
  }));
  return (
    <>
      <div className="mt-3">
        <DataDate date={dataDate} />
      </div>
      <div className="mt-6">
        <StockTable rows={rows} closeDate={dataDate} live />
      </div>
    </>
  );
}
