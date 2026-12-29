import type { Metadata } from "next";
import { Suspense } from "react";
import { BacktestForm } from "@/components/backtest/backtest-form";
import { getTickerRanges } from "@/lib/data/queries";

export const metadata: Metadata = {
  title: "Backtest strategi",
  description: "Uji strategi MA Cross atau RSI pada saham Bursa Efek Indonesia dengan data harga harian sampai 5 tahun.",
};

export default function BacktestPage({ searchParams }: PageProps<"/backtest">) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <div className="max-w-3xl">
        <h1 className="text-3xl sm:text-4xl">Pernahkah strategi ini berhasil?</h1>
        <p className="mt-3 text-ink-soft">
          Pilih saham dan aturan beli-jual. Kupas menjalankannya hari demi hari di data harga lama, lalu
          membandingkan hasilnya dengan cara paling sederhana: beli di hari pertama dan simpan sampai akhir.
        </p>
      </div>
      <div className="mt-8">
        <Suspense fallback={<p role="status" className="text-ink-soft">Memuat daftar saham dan rentang data…</p>}>
          <FormLoader searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function FormLoader({ searchParams }: { searchParams: PageProps<"/backtest">["searchParams"] }) {
  const [options, sp] = await Promise.all([getTickerRanges(), searchParams]);
  const raw = Array.isArray(sp.ticker) ? sp.ticker[0] : sp.ticker;
  const initialTicker = raw?.toUpperCase();
  return <BacktestForm key={initialTicker ?? "default"} options={options} initialTicker={initialTicker} />;
}
