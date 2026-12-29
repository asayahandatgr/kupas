import type { Metadata } from "next";
import { Suspense } from "react";
import { DataDate } from "@/components/data-date";
import { StockTable, type StockRow } from "@/components/stock/stock-table";
import { getStockList } from "@/lib/data/queries";
import { TableSkeleton } from "./table-skeleton";

export const metadata: Metadata = {
  title: "Daftar saham BEI",
  description:
    "Harga terakhir, perubahan harian, grafik 1 bulan, nilai transaksi, dan RSI untuk saham-saham di Bursa Efek Indonesia.",
};

export default function SahamPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <h1 className="text-3xl sm:text-4xl">Saham di Bursa Efek Indonesia</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Diurutkan dari nilai transaksi harian terbesar, karena saham yang ramai ditransaksikan lebih mudah dibeli dan
        dijual. Pilih kode saham untuk melihat grafik, indikator, dan penjelasannya.
      </p>
      <Suspense fallback={<TableSkeleton />}>
        <StockList />
      </Suspense>
    </div>
  );
}

async function StockList() {
  const { stocks, dataDate } = await getStockList();
  const withData = stocks.filter((s) => s.snapshot);
  const rows: StockRow[] = withData.map((s) => {
    const snap = s.snapshot!;
    return {
      ticker: s.ticker,
      name: s.name,
      sector: s.sector,
      isLq45: s.is_lq45,
      close: snap.close,
      change1d: snap.change_1d_pct,
      rsi14: snap.rsi14,
      value20: snap.volume_avg20 !== null ? snap.volume_avg20 * snap.close : null,
      sparkline: snap.sparkline,
    };
  });
  const sectors = [...new Set(withData.map((s) => s.sector))].sort((a, b) => a.localeCompare(b, "id"));
  const missing = stocks.length - withData.length;

  return (
    <>
      <div className="mt-3">
        <DataDate date={dataDate} />
        {missing > 0 && (
          <p className="mt-1 text-sm text-ink-soft">
            {missing} dari {stocks.length} saham tercatat tidak ditampilkan karena sumber data belum punya harganya
            (biasanya saham yang sedang disuspensi atau baru tercatat).
          </p>
        )}
      </div>
      <div className="mt-6">
        <StockTable rows={rows} sectors={sectors} closeDate={dataDate} live />
      </div>
    </>
  );
}
