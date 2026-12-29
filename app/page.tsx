import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { StaticLine } from "@/components/charts/static-line";
import { Change } from "@/components/stock/change";
import { explainKey, readAiCache } from "@/lib/ai/cache";
import { AI_CLOSING } from "@/lib/copy";
import { getLandingExample, LANDING_TICKER } from "@/lib/data/landing";
import { formatDate, formatNumber, formatPct, formatRupiah } from "@/lib/format";
import { rsiZone } from "@/lib/rsi-zone";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="grid gap-10 border-b border-ink pb-12 pt-10 sm:pt-16 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
        <div>
          <h1 className="text-[2.5rem] leading-[1.05] sm:text-6xl">
            Sebelum ikut beli saham, <span className="stabilo">kupas dulu grafiknya.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg">
            Banyak investor pemula membeli saham karena ramai dibicarakan. Kupas menjelaskan kondisi saham-saham di Bursa
            Efek Indonesia dalam bahasa sehari-hari, lalu membantu kamu menguji strategi beli-jual di data harga masa lalu.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/saham" className="btn btn-primary">
              Lihat daftar saham
            </Link>
            <Link href="/backtest" className="btn btn-secondary">
              Uji strategi di backtest
            </Link>
          </div>
        </div>

        <Suspense fallback={<p className="text-sm text-ink-soft" role="status">Memuat contoh {LANDING_TICKER}…</p>}>
          <Specimen />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <Features />
      </Suspense>

      <section className="mt-16 grid gap-6 border-t-2 border-ink pt-8 md:grid-cols-[1fr_1.4fr]">
        <h2 className="text-2xl sm:text-3xl">Yang tidak dilakukan Kupas</h2>
        <div className="max-w-prose space-y-3">
          <p>
            Kupas tidak memberi sinyal beli atau jual, tidak menebak harga besok, dan tidak menampilkan harga
            realtime. Selama jam bursa harga diperbarui setiap menit dengan jeda sekitar 10 menit, dan data harian
            disimpan setelah bursa tutup.
          </p>
          <p className="text-ink-soft">
            Kupas adalah alat analisis dan edukasi, bukan rekomendasi investasi. Keputusan dan risikonya tetap ada di
            tangan kamu.{" "}
            <Link href="/tentang" className="link text-ink">
              Baca metodologi dan sumber data
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

/** Cuplikan nyata satu saham, seperti potongan halaman koran. */
async function Specimen() {
  const ex = await getLandingExample();
  if (!ex) {
    return (
      <div className="border-t-2 border-ink pt-4">
        <p className="font-semibold">Contoh data belum tersedia.</p>
        <p className="mt-1 text-sm text-ink-soft">Cuplikan muncul setelah data harga pertama tersimpan.</p>
      </div>
    );
  }
  const s = ex.snapshot;
  const zone = rsiZone(s.rsi14);
  return (
    <figure className="self-end border-t-2 border-ink pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <Link href={`/saham/${ex.stock.ticker}`} className="font-serif text-3xl font-semibold hover:underline">
          {ex.stock.ticker}
        </Link>
        <p className="text-right">
          <span className="num text-2xl font-semibold">{formatRupiah(s.close)}</span>{" "}
          <Change value={s.change_1d_pct} />
        </p>
      </div>
      <p className="text-sm text-ink-soft">{ex.stock.name}</p>
      <div className="mt-4">
        <StaticLine
          values={ex.year.closes}
          overlay={ex.year.sma50}
          height={150}
          label={`Harga ${ex.stock.ticker} satu tahun terakhir dengan garis rata-rata 50 hari`}
        />
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-rule pt-3 text-sm">
        <div>
          <dt className="text-ink-soft">1 tahun</dt>
          <dd className="font-semibold">
            <Change value={s.change_1y_pct} decimals={1} />
          </dd>
        </div>
        <div>
          <dt className="text-ink-soft">RSI 14</dt>
          <dd className="num font-semibold">
            {formatNumber(s.rsi14, 1)}
            {zone && <span className="block text-xs font-normal text-ink-soft">{zone}</span>}
          </dd>
        </div>
        <div>
          <dt className="text-ink-soft">vs SMA 50</dt>
          <dd className="font-semibold">
            <Change value={s.sma50 ? (s.close / s.sma50 - 1) * 100 : null} decimals={1} />
          </dd>
        </div>
      </dl>
      <figcaption className="mt-3 text-xs text-ink-soft">
        Data asli per {formatDate(s.date)}. Garis putus-putus: rata-rata harga 50 hari.
      </figcaption>
    </figure>
  );
}

async function Features() {
  const ex = await getLandingExample();
  const bt = ex?.backtest;
  return (
    <div className="mt-12 space-y-14">
      <section className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-12">
        <div>
          <p className="kicker">Grafik dan indikator</p>
          <h2 className="mt-1 text-2xl sm:text-3xl">Lima indikator, dihitung sendiri dari data harian.</h2>
        </div>
        <div className="max-w-prose space-y-3">
          <p>
            Setiap saham punya grafik candlestick dengan volume, rentang 1 bulan sampai 5 tahun, dan indikator SMA 20,
            50, 200, Bollinger Bands, RSI 14, serta MACD. Nyalakan yang ingin kamu pelajari, matikan sisanya.
          </p>
          <p className="text-ink-soft">
            Rumus setiap indikator ditulis terbuka di halaman{" "}
            <Link href="/tentang#indikator" className="link text-ink">
              metodologi
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="border-y border-rule py-10">
        <p className="kicker">Penjelasan dalam bahasa sehari-hari</p>
        <h2 className="mt-1 max-w-2xl text-2xl sm:text-3xl">Angkanya dihitung Kupas. AI hanya menceritakannya.</h2>
        <Suspense fallback={<p className="mt-4 text-ink-soft">Memuat contoh penjelasan…</p>}>
          <ExplainExcerpt ticker={ex?.stock.ticker ?? LANDING_TICKER} date={ex?.snapshot.date ?? null} />
        </Suspense>
      </section>

      <section className="grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-12">
        <div className="order-2 md:order-1">
          {bt ? (
            <table className="w-full border-collapse text-left">
              <caption className="pb-2 text-left text-sm text-ink-soft">
                MA Cross {bt.fast}/{bt.slow} di {LANDING_TICKER}, {formatDate(bt.startDate)} sampai{" "}
                {formatDate(bt.endDate)}, modal Rp10.000.000
              </caption>
              <tbody>
                <tr className="border-y border-ink">
                  <th scope="row" className="py-3 font-normal">
                    Strategi MA Cross
                  </th>
                  <td className="py-3 text-right text-2xl font-semibold">
                    <span className="stabilo num">{formatPct(bt.totalReturnPct, 1, true)}</span>
                  </td>
                </tr>
                <tr className="border-b border-rule">
                  <th scope="row" className="py-3 font-normal">
                    Beli lalu simpan
                  </th>
                  <td className="py-3 text-right text-xl font-semibold">
                    <Change value={bt.buyAndHoldReturnPct} decimals={1} />
                  </td>
                </tr>
                <tr className="border-b border-rule text-sm text-ink-soft">
                  <th scope="row" className="py-2 font-normal">
                    Jumlah transaksi, penurunan terdalam
                  </th>
                  <td className="num py-2 text-right">
                    {bt.tradeCount} transaksi, {formatPct(bt.maxDrawdownPct, 1)}
                  </td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="text-ink-soft">Contoh backtest muncul setelah data harga tersedia.</p>
          )}
        </div>
        <div className="order-1 md:order-2">
          <p className="kicker">Backtest</p>
          <h2 className="mt-1 text-2xl sm:text-3xl">Uji dulu di data lama, sebelum pakai uang sungguhan.</h2>
          <p className="mt-3 max-w-prose">
            Pilih strategi MA Cross atau RSI, atur parameter dan modal, lalu lihat hasilnya dibanding beli lalu
            simpan. Biaya broker dan pembelian per lot ikut dihitung. Hasilnya punya link sendiri untuk dibagikan.
          </p>
          <Link href={`/backtest?ticker=${LANDING_TICKER}`} className="btn btn-secondary mt-5">
            Coba backtest {LANDING_TICKER}
          </Link>
        </div>
      </section>
    </div>
  );
}

async function ExplainExcerpt({ ticker, date }: { ticker: string; date: string | null }) {
  await connection();
  const text = date ? await readAiCache(explainKey(ticker, date)).catch(() => null) : null;
  const first = text
    ?.split(/\n{2,}/)
    .map((p) => p.trim())
    .find((p) => p && p !== AI_CLOSING);

  if (!first) {
    return (
      <div className="mt-5 max-w-prose">
        <p>
          Di setiap halaman saham ada panel &quot;Jelaskan saham ini&quot;. Kupas menghitung harga, rata-rata, RSI, dan
          MACD, lalu AI menuliskannya dalam 3 sampai 5 paragraf pendek. AI dilarang memberi saran beli atau jual dan
          dilarang menebak harga.
        </p>
        <Link href={`/saham/${ticker}`} className="btn btn-secondary mt-5">
          Baca penjelasan {ticker}
        </Link>
      </div>
    );
  }

  return (
    <figure className="mt-6 grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:gap-12">
      <blockquote className="font-serif text-xl leading-relaxed sm:text-2xl">
        <p>{first}</p>
      </blockquote>
      <figcaption className="text-sm text-ink-soft md:pt-2">
        Paragraf pertama penjelasan {ticker} untuk data {formatDate(date)}. AI dilarang memberi saran beli atau jual
        dan dilarang menebak harga.
        <Link href={`/saham/${ticker}`} className="link mt-3 block text-ink">
          Baca penjelasan lengkapnya
        </Link>
      </figcaption>
    </figure>
  );
}
