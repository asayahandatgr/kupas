import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AiExplainPanel } from "@/components/ai/ai-explain-panel";
import { CandlestickChart } from "@/components/charts/candlestick-chart";
import { DataDate } from "@/components/data-date";
import { LivePrice } from "@/components/live/live-price";
import { LiveQuoteProvider } from "@/components/live/live-quote-context";
import { StockStats } from "@/components/stock/stock-stats";
import { FundamentalPanel } from "@/components/stock/fundamental-panel";
import { NewsPanel } from "@/components/stock/news-panel";
import { WatchButton } from "@/components/account/watch-button";
import { getFundamentals } from "@/lib/data/queries-extra";
import { PriceLevels } from "@/components/stock/price-levels";
import { TradePlan } from "@/components/stock/trade-plan";
import { computeLevels } from "@/lib/levels";
import { explainKey, readAiCache } from "@/lib/ai/cache";
import { addDays } from "@/lib/backtest/schema";
import { getChartBars, getMarketDate, getStock, type StockWithSnapshot } from "@/lib/data/queries";
import { formatCompact, formatDate } from "@/lib/format";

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
        Semua saham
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
  const [bars, marketDate] = await Promise.all([
    s ? getChartBars(ticker, s.date) : Promise.resolve([]),
    getMarketDate(),
  ]);
  const levels = s ? computeLevels(bars, s.close) : [];

  return (
    <LiveQuoteProvider ticker={stock.ticker}>
    <article className="mt-3">
      <header className="grid gap-4 border-b border-ink pb-5 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="kicker">
            {stock.sector}
            {stock.sub_sector && stock.sub_sector !== stock.sector && `, ${stock.sub_sector}`}
            {stock.is_lq45 && " · anggota LQ45"}
            {!stock.is_listed && " · sudah tidak tercatat di BEI"}
          </p>
          <h1 className="mt-1 text-4xl sm:text-5xl">{stock.ticker}</h1>
          <p className="mt-1 text-lg">{stock.name}</p>
        </div>
        {s && <LivePrice close={s.close} changePct={s.change_1d_pct} closeDate={s.date} />}
      </header>

      <div className="mt-3">
        <DataDate date={s?.date ?? null} />
        <div className="mt-3">
          <WatchButton ticker={stock.ticker} />
        </div>
        <StockWarnings stock={stock} marketDate={marketDate} />
        <p className="mt-1 max-w-prose text-sm text-ink-soft">
          Selama jam bursa, harga di atas dan candle terakhir diperbarui setiap menit dengan harga sementara dari Yahoo
          Finance, tertunda sekitar 10 menit. Indikator, statistik, penjelasan, dan backtest memakai harga penutupan.
        </p>
      </div>

      <div className="mt-6">
        <CandlestickChart bars={bars} ticker={stock.ticker} levels={levels} />
      </div>

      {s && bars.length > 0 && (
        <section aria-labelledby="fund-heading" className="mt-12 grid gap-10 lg:grid-cols-2">
          <div>
            <h2 id="fund-heading" className="text-2xl">
              Fundamental
            </h2>
            <div className="mt-4">
              <Suspense fallback={<p role="status" className="text-ink-soft">Memuat data fundamental…</p>}>
                <FundamentalLoader ticker={stock.ticker} />
              </Suspense>
            </div>
          </div>
          <div>
            <h2 className="text-2xl">Kenapa harganya bergerak?</h2>
            <div className="mt-4">
              <Suspense fallback={<p role="status" className="text-ink-soft">Mencari berita {stock.ticker}…</p>}>
                <NewsPanel ticker={stock.ticker} name={stock.name} bars={bars.slice(-30)} />
              </Suspense>
            </div>
          </div>
        </section>
      )}

      {s && bars.length > 0 && (
        <section aria-labelledby="plan-heading" className="mt-12">
          <h2 id="plan-heading" className="text-2xl">
            Level harga dan rencana trading
          </h2>
          <p className="mt-2 max-w-prose border-l-0 text-sm font-semibold">
            Bagian ini adalah analisis data harga masa lalu, bukan ajakan atau rekomendasi untuk membeli atau menjual{" "}
            {stock.ticker}. Keputusan dan risikonya ada di tanganmu.
          </p>
          <div className="mt-6 grid gap-10 lg:grid-cols-2">
            <div>
              <h3 className="text-xl">Peta level harga</h3>
              <p className="mt-1 text-sm text-ink-soft">
                Angka yang sering diperhatikan pelaku pasar, dihitung dari data harga. Nyalakan &quot;Level harga&quot; di
                grafik untuk melihat posisinya.
              </p>
              <div className="mt-4">
                <PriceLevels levels={levels} close={s.close} closeDate={s.date} />
              </div>
            </div>
            <div>
              <h3 className="text-xl">Kalkulator rencana</h3>
              <div className="mt-1">
                <TradePlan ticker={stock.ticker} bars={bars.slice(-300)} close={s.close} closeDate={s.date} />
              </div>
            </div>
          </div>
        </section>
      )}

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
    </LiveQuoteProvider>
  );
}

async function FundamentalLoader({ ticker }: { ticker: string }) {
  return <FundamentalPanel f={await getFundamentals(ticker)} ticker={ticker} />;
}

/** Batas nilai transaksi harian rata-rata. Di bawah ini, indikator dan backtest mudah menyesatkan. */
const THIN_TRADING_VALUE = 1_000_000_000;

function StockWarnings({ stock, marketDate }: { stock: StockWithSnapshot; marketDate: string | null }) {
  const s = stock.snapshot;
  const value20 = s && s.volume_avg20 !== null ? s.volume_avg20 * s.close : null;
  const notes: string[] = [];
  if (s && marketDate && addDays(s.date, 5) < marketDate) {
    notes.push(
      `Data terakhir saham ini ${formatDate(s.date)}. Sejak itu tidak ada transaksi yang tercatat di sumber data, biasanya karena saham sedang disuspensi.`,
    );
  }
  if (value20 !== null && value20 < THIN_TRADING_VALUE) {
    notes.push(
      `Saham ini jarang ditransaksikan: rata-rata nilai transaksi 20 hari terakhir hanya Rp${formatCompact(value20)} per hari. Harga bisa melompat dengan sedikit transaksi, jadi indikator dan hasil backtest mudah menyesatkan.`,
    );
  }
  if (stock.board === "Pemantauan Khusus") {
    notes.push(
      "Saham ini ada di Papan Pemantauan Khusus BEI, yaitu papan untuk saham dengan kondisi tertentu seperti likuiditas sangat rendah atau masalah keuangan. Periksa pengumuman BEI sebelum mengambil keputusan.",
    );
  }
  if (notes.length === 0) return null;
  return (
    <div className="mt-4 max-w-prose border-y-2 border-ink py-3">
      <p className="font-semibold">Perhatikan sebelum membaca grafik</p>
      {notes.map((n) => (
        <p key={n} className="mt-1 text-sm">
          {n}
        </p>
      ))}
    </div>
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
