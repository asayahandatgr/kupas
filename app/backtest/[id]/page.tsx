import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShareButton } from "@/components/backtest/share-button";
import { EquityCurve } from "@/components/charts/equity-curve";
import { Change } from "@/components/stock/change";
import { UUID_RE } from "@/lib/api";
import { strategyLabel, strategyRule } from "@/lib/backtest/labels";
import { getBacktest, type StoredBacktest } from "@/lib/data/queries";
import { formatDate, formatNumber, formatPct, formatRupiah } from "@/lib/format";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

async function load(params: PageProps<"/backtest/[id]">["params"]) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return null;
  return getBacktest(id.toLowerCase());
}

export async function generateMetadata({ params }: PageProps<"/backtest/[id]">): Promise<Metadata> {
  const bt = await load(params);
  if (!bt) return { title: "Hasil backtest tidak ditemukan" };
  const title = `Backtest ${strategyLabel(bt.strategy)} di ${bt.ticker}: ${formatPct(bt.result.totalReturnPct, 1, true)}`;
  const description = `${formatDate(bt.start_date)} sampai ${formatDate(bt.end_date)}. Strategi ${formatPct(
    bt.result.totalReturnPct,
    1,
    true,
  )}, beli lalu simpan ${formatPct(bt.result.buyAndHoldReturnPct, 1, true)}, ${bt.result.tradeCount} transaksi. Simulasi data masa lalu, bukan rekomendasi.`;
  const url = `/backtest/${bt.id}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "article", siteName: "Kupas", locale: "id_ID" },
    twitter: { card: "summary", title, description },
  };
}

export default function BacktestResultPage({ params }: PageProps<"/backtest/[id]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      <Link href="/backtest" className="link text-sm text-ink-soft hover:text-ink">
        Jalankan backtest lain
      </Link>
      <Suspense fallback={<p role="status" className="mt-6 text-ink-soft">Memuat hasil backtest…</p>}>
        <Result params={params} />
      </Suspense>
    </div>
  );
}

async function Result({ params }: { params: PageProps<"/backtest/[id]">["params"] }) {
  const bt = await load(params);
  if (!bt) notFound();
  return <ResultView bt={bt} />;
}

function ResultView({ bt }: { bt: StoredBacktest }) {
  const r = bt.result;
  const beat = r.totalReturnPct - r.buyAndHoldReturnPct;
  const stats: { label: string; value: React.ReactNode; note?: string }[] = [
    { label: "Nilai akhir", value: <span className="num">{formatRupiah(r.finalValue)}</span>, note: `dari modal ${formatRupiah(bt.params.capital)}` },
    { label: "CAGR", value: <Change value={r.cagrPct} />, note: "pertumbuhan rata-rata per tahun" },
    { label: "Penurunan terdalam", value: <span className="num down">{formatPct(r.maxDrawdownPct, 1)}</span>, note: "dari puncak nilai portofolio" },
    { label: "Jumlah transaksi", value: <span className="num">{formatNumber(r.tradeCount)}</span>, note: "beli lalu jual dihitung satu" },
    {
      label: "Transaksi untung",
      value: <span className="num">{r.winRatePct === null ? "–" : formatPct(r.winRatePct, 0)}</span>,
      note: r.winRatePct === null ? "tidak ada transaksi" : "setelah biaya",
    },
  ];

  return (
    <article className="mt-3">
      <header className="border-b border-ink pb-6">
        <p className="kicker">
          {bt.ticker}
          {bt.stock?.name ? `, ${bt.stock.name}` : ""} · {formatDate(bt.start_date)} sampai {formatDate(bt.end_date)}
        </p>
        <h1 className="mt-1 text-3xl sm:text-4xl">{strategyLabel(bt.strategy)}</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">{strategyRule(bt.strategy)}</p>

        <div className="mt-6 grid gap-6 sm:grid-cols-[auto_auto_1fr] sm:items-end">
          <div>
            <p className="text-sm text-ink-soft">Total return strategi</p>
            <p className="mt-1 text-4xl font-semibold sm:text-5xl">
              <span className="stabilo num">{formatPct(r.totalReturnPct, 1, true)}</span>
            </p>
          </div>
          <div className="sm:border-l sm:border-rule sm:pl-6">
            <p className="text-sm text-ink-soft">Beli lalu simpan</p>
            <p className="mt-1 text-2xl font-semibold">
              <Change value={r.buyAndHoldReturnPct} decimals={1} />
            </p>
          </div>
          <p className="text-sm sm:pb-1 sm:text-right">
            {beat >= 0
              ? `Strategi ${formatNumber(beat, 1)} poin persen di atas beli lalu simpan pada periode ini.`
              : `Strategi ${formatNumber(-beat, 1)} poin persen di bawah beli lalu simpan pada periode ini.`}
          </p>
        </div>
      </header>

      <dl className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="border-b border-rule py-4">
            <dt className="text-sm text-ink-soft">{s.label}</dt>
            <dd className="mt-0.5 text-xl font-semibold">{s.value}</dd>
            {s.note && <dd className="text-xs text-ink-soft">{s.note}</dd>}
          </div>
        ))}
      </dl>

      <section aria-labelledby="curve-heading" className="mt-10">
        <h2 id="curve-heading" className="text-2xl">
          Bagaimana nilai {formatRupiah(bt.params.capital)} bergerak?
        </h2>
        <div className="mt-3">
          <EquityCurve
            points={r.equityCurve}
            label={`Kurva nilai portofolio strategi dibanding beli lalu simpan, ${formatRupiah(bt.params.capital)} menjadi ${formatRupiah(r.finalValue)}`}
          />
        </div>
      </section>

      <section aria-labelledby="trades-heading" className="mt-10">
        <h2 id="trades-heading" className="text-2xl">
          Semua transaksi
        </h2>
        {r.trades.length === 0 ? (
          <p className="mt-3 max-w-prose text-ink-soft">
            Strategi tidak pernah memberi sinyal beli pada periode ini, jadi modal tetap utuh sebagai kas. Coba
            periode lebih panjang atau parameter lain.
          </p>
        ) : (
          <div className="relative mt-3 overflow-x-auto border-t-2 border-ink">
            <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
              <caption className="sr-only">Daftar transaksi backtest, dari yang paling awal</caption>
              <thead>
                <tr className="border-b border-ink">
                  <th scope="col" className="px-2 py-2">No.</th>
                  <th scope="col" className="px-2 py-2">Beli</th>
                  <th scope="col" className="px-2 py-2 text-right">Harga beli</th>
                  <th scope="col" className="px-2 py-2">Jual</th>
                  <th scope="col" className="px-2 py-2 text-right">Harga jual</th>
                  <th scope="col" className="px-2 py-2 text-right">Lot</th>
                  <th scope="col" className="px-2 py-2 text-right">Return</th>
                </tr>
              </thead>
              <tbody>
                {r.trades.map((t, i) => (
                  <tr key={i} className="border-b border-rule">
                    <td className="num px-2 py-2 text-ink-soft">{i + 1}</td>
                    <td className="num px-2 py-2">{formatDate(t.entryDate, true)}</td>
                    <td className="num px-2 py-2 text-right">{formatRupiah(t.entryPrice)}</td>
                    <td className="px-2 py-2">
                      <span className="num">{formatDate(t.exitDate, true)}</span>
                      {t.closedAtEnd && <span className="block text-xs text-ink-soft">ditutup di akhir periode</span>}
                    </td>
                    <td className="num px-2 py-2 text-right">{formatRupiah(t.exitPrice)}</td>
                    <td className="num px-2 py-2 text-right">{formatNumber(t.lots)}</td>
                    <td className="px-2 py-2 text-right">
                      <Change value={t.returnPct} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-10 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-[1fr_auto]">
        <div className="max-w-prose text-sm text-ink-soft">
          <h2 className="font-sans text-base font-semibold text-ink">Asumsi simulasi</h2>
          <p className="mt-2">
            Sinyal dihitung dari harga penutupan, transaksi dijalankan di harga pembukaan hari bursa berikutnya.
            Pembelian per lot dengan biaya beli {formatPct(bt.params.buyFeePct, 2)} dan biaya jual{" "}
            {formatPct(bt.params.sellFeePct, 2)}. Dividen tidak dihitung. Hasil masa lalu tidak menjamin hasil di
            masa depan.
          </p>
        </div>
        <div className="md:w-72">
          <ShareButton url={`${siteUrl}/backtest/${bt.id}`} />
          <Link href={`/backtest?ticker=${bt.ticker}`} className="link mt-2 inline-block text-sm">
            Uji parameter lain untuk {bt.ticker}
          </Link>
        </div>
      </section>
    </article>
  );
}
