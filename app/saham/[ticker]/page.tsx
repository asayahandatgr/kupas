import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AiExplainPanel } from "@/components/ai/ai-explain-panel";
import { CandlestickChart } from "@/components/charts/candlestick-chart";
import { DataDate } from "@/components/data-date";
import { Change } from "@/components/stock/change";
import { StockStats } from "@/components/stock/stock-stats";
import { explainKey, readAiCache } from "@/lib/ai/cache";
import { getChartBars, getStock } from "@/lib/data/queries";
import { formatDate, formatRupiah } from "@/lib/format";

const TICKER_RE = /^[A-Z]{4}$/;

export async function generateMetadata({ params }: PageProps<"/saham/[ticker]">): Promise<Metadata> {
  const ticker = (await params).ticker.toUpperCase();
  if (!TICKER_RE.test(ticker)) return { title: "Saham tidak ditemukan" };
  const stock = await getStock(ticker);
  if (!stock) return { title: "Saham tidak ditemukan" };
  return {
    title: `${stock.ticker}, ${stock.name}`,
    description: `Grafik harga, indikator SMA, RSI, MACD, dan penjelasan kondisi ${stock.name} (${stock.ticker}) dalam bahasa sehari-hari.`,
  };
}

export default function StockPage({ params }: PageProps<"/saham/[ticker]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      <Link href="/saham" className="link text-sm text-ink-soft hover:text-ink">
        Semua saham LQ45
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <StockDetail params={params} />
      </Suspense>
    </div>
  );
}

async function StockDetail({ params }: { params: PageProps<"/saham/[ticker]">["params"] }) {
  const ticker = (await params).ticker.toUpperCase();
  if (!TICKER_RE.test(ticker)) notFound();
  const stock = await getStock(ticker);
  if (!stock) notFound();

  const s = stock.snapshot;
  const bars = s ? await getChartBars(ticker, s.date) : [];

  return (
    <article className="mt-3">
      <header className="grid gap-4 border-b border-ink pb-5 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="kicker">
            {stock.sector}
            {!stock.is_lq45 && " · sudah keluar dari LQ45"}
          </p>
          <h1 className="mt-1 text-4xl sm:text-5xl">{stock.ticker}</h1>
          <p className="mt-1 text-lg">{stock.name}</p>
        </div>
        {s && (
          <div className="sm:text-right">
            <p className="text-sm text-ink-soft">Harga penutupan {formatDate(s.date, true)}</p>
            <p className="mt-1 text-3xl font-semibold sm:text-4xl">
              <span className="stabilo num">{formatRupiah(s.close)}</span>
            </p>
            <p className="mt-1">
              <Change value={s.change_1d_pct} /> <span className="text-sm text-ink-soft">dari penutupan sebelumnya</span>
            </p>
          </div>
        )}
      </header>

      <div className="mt-3">
        <DataDate date={s?.date ?? null} />
      </div>

      <div className="mt-6">
        <CandlestickChart bars={bars} ticker={stock.ticker} />
      </div>

      {s && (
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <Suspense fallback={<AiPanelSkeleton />}>
            <AiPanel ticker={stock.ticker} dataDate={s.date} />
          </Suspense>
          <aside aria-labelledby="stats-heading">
            <h2 id="stats-heading" className="text-xl">
              Statistik ringkas
            </h2>
            <div className="mt-3">
              <StockStats s={s} />
            </div>
            <Link href={`/backtest?ticker=${stock.ticker}`} className="btn btn-secondary mt-6 w-full">
              Uji strategi untuk {stock.ticker}
            </Link>
          </aside>
        </div>
      )}
    </article>
  );
}

/** Dibaca per request, karena cache penjelasan bisa terisi kapan saja oleh pengunjung lain. */
async function AiPanel({ ticker, dataDate }: { ticker: string; dataDate: string }) {
  await connection();
  const cached = await readAiCache(explainKey(ticker, dataDate)).catch(() => null);
  return <AiExplainPanel ticker={ticker} dataDate={dataDate} cached={cached} />;
}

function AiPanelSkeleton() {
  return (
    <section className="border-t-2 border-ink pt-4" aria-busy="true">
      <p className="font-serif text-2xl font-semibold">Jelaskan saham ini</p>
      <p role="status" className="mt-4 text-ink-soft">
        Memeriksa penjelasan yang sudah tersimpan…
      </p>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="mt-3" role="status" aria-live="polite">
      <p className="text-sm text-ink-soft">Memuat grafik dan statistik saham…</p>
      <div className="mt-4 h-24 border-b border-ink" aria-hidden="true">
        <div className="h-10 w-32 bg-rule" />
        <div className="mt-3 h-5 w-56 bg-rule/60" />
      </div>
      <div className="mt-8 h-[340px] border border-rule bg-surface" aria-hidden="true" />
    </div>
  );
}
