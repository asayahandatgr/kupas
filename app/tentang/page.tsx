import type { Metadata } from "next";
import Link from "next/link";
import lq45 from "@/data/lq45.json";
import stockList from "@/data/stocks.json";
import { AI_CLOSING, DISCLAIMER_SHORT } from "@/lib/copy";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Tentang, sumber data, dan metodologi",
  description: "Sumber data harga, daftar saham, rumus indikator, aturan backtest, dan disclaimer Kupas.",
};

const sections = [
  { id: "sumber-data", label: "Sumber data" },
  { id: "daftar-saham", label: "Daftar saham" },
  { id: "indikator", label: "Indikator" },
  { id: "level-harga", label: "Level harga" },
  { id: "backtest", label: "Backtest" },
  { id: "ai", label: "Penjelasan AI" },
  { id: "disclaimer", label: "Disclaimer" },
];

export default function TentangPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <h1 className="text-3xl sm:text-4xl">Tentang Kupas</h1>
      <p className="mt-3 max-w-2xl text-lg">
        Kupas adalah proyek portofolio untuk membantu investor pemula membaca grafik saham Indonesia dan menguji
        strategi dengan data masa lalu. Halaman ini menjelaskan dari mana angkanya berasal dan bagaimana angka itu
        dihitung.
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label="Isi halaman" className="lg:sticky lg:top-6 lg:self-start">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm lg:flex-col">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="link inline-flex min-h-11 items-center lg:min-h-9">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="max-w-prose space-y-12">
          <section id="sumber-data" aria-labelledby="h-sumber">
            <h2 id="h-sumber" className="text-2xl">
              Sumber data
            </h2>
            <p className="mt-3">
              Harga harian (pembukaan, tertinggi, terendah, penutupan, volume) diambil dari endpoint chart Yahoo Finance,
              yang tidak resmi dan bisa berubah sewaktu-waktu. Harga sudah disesuaikan dengan stock split, tetapi tidak
              dengan dividen.
            </p>
            <p className="mt-3">
              Data diperbarui otomatis setiap hari bursa sekitar pukul 17.00 WIB, setelah bursa tutup. Selama jam bursa,
              harga terakhir dan perubahan harian ikut diperbarui setiap menit dengan harga sementara dari Yahoo Finance,
              yang tertunda sekitar 10 menit. Kupas tidak menampilkan harga realtime, karena harga realtime Bursa Efek
              Indonesia butuh lisensi berbayar. Indikator, statistik, penjelasan, dan backtest selalu memakai harga
              penutupan. Kalau sumber data sedang bermasalah, Kupas tetap menampilkan data terakhir yang tersimpan.
            </p>
            <p className="mt-3">
              Grafik memakai{" "}
              <a href="https://www.tradingview.com/lightweight-charts/" className="link" rel="noopener noreferrer">
                TradingView Lightweight Charts
              </a>
              .
            </p>
          </section>

          <section id="daftar-saham" aria-labelledby="h-daftar">
            <h2 id="h-daftar" className="text-2xl">
              Daftar saham dan LQ45
            </h2>
            <p className="mt-3">
              Daftar saham, sektor, dan papan pencatatan diambil dari {stockList.source}, per{" "}
              {formatDate(stockList.fetchedAt)} ({stockList.stocks.length} saham). Saham yang belum punya data di sumber
              harga (biasanya sedang disuspensi atau baru tercatat) tidak tampil di daftar.
            </p>
            <p className="mt-3">
              Label LQ45 memakai daftar periode <strong>{lq45.period}</strong> ({lq45.stocks.length} saham). {lq45.source}
            </p>
            <p className="mt-3">
              Data harga disimpan 10 tahun untuk saham LQ45 dan 5 tahun untuk saham lain. Karena backtest butuh 1 tahun
              data pemanasan, periode backtest saham di luar LQ45 paling panjang sekitar 4 tahun.
            </p>
            <p className="mt-3 text-ink-soft">
              Saham dengan nilai transaksi rata-rata di bawah Rp1 miliar per hari, atau yang ada di Papan Pemantauan
              Khusus, diberi peringatan di halamannya, karena indikator dan backtest saham seperti ini mudah menyesatkan.
            </p>
          </section>

          <section id="indikator" aria-labelledby="h-indikator">
            <h2 id="h-indikator" className="text-2xl">
              Indikator
            </h2>
            <p className="mt-3">
              Semua indikator dihitung dari harga penutupan harian, ditulis sendiri tanpa library, dan diuji dengan nilai
              acuan.
            </p>
            <dl className="mt-4 divide-y divide-rule border-y border-rule">
              <Formula term="SMA (n hari)">Rata-rata harga penutupan n hari terakhir.</Formula>
              <Formula term="EMA (n hari)">
                EMA hari ini = penutupan × k + EMA kemarin × (1 − k), dengan k = 2 / (n + 1). Nilai awal memakai SMA n
                hari.
              </Formula>
              <Formula term="RSI 14">
                Metode Wilder. Rata-rata kenaikan dan penurunan 14 hari pertama memakai rata-rata biasa, lalu rata-rata
                baru = (rata-rata lama × 13 + nilai hari ini) / 14. RSI = 100 − 100 / (1 + rata-rata kenaikan /
                rata-rata penurunan). Di atas 70 biasa disebut jenuh beli, di bawah 30 jenuh jual.
              </Formula>
              <Formula term="MACD 12, 26, 9">
                EMA 12 − EMA 26. Garis sinyal adalah EMA 9 dari MACD. Histogram = MACD − sinyal.
              </Formula>
              <Formula term="Bollinger Bands">
                Garis tengah SMA 20. Pita atas dan bawah = garis tengah ± 2 × standar deviasi 20 hari.
              </Formula>
              <Formula term="Perubahan 1 bulan, 1 tahun">
                Dibanding harga penutupan 21 dan 252 hari bursa sebelumnya. Tertinggi dan terendah 52 minggu diambil dari
                252 hari bursa terakhir.
              </Formula>
            </dl>
          </section>

          <section id="level-harga" aria-labelledby="h-level">
            <h2 id="h-level" className="text-2xl">
              Peta level harga dan kalkulator rencana
            </h2>
            <p className="mt-3">
              Kupas tidak memberi rekomendasi area beli atau jual, karena aturan OJK (POJK No. 6 Tahun 2026) mewajibkan
              izin penasihat investasi untuk rekomendasi produk pasar modal. Yang ditampilkan adalah angka yang dihitung
              dengan rumus berikut.
            </p>
            <dl className="mt-4 divide-y divide-rule border-y border-rule">
              <Formula term="Titik balik">
                Hari yang harga tertingginya paling tinggi (atau harga terendahnya paling rendah) dibanding 5 hari bursa
                sebelum dan sesudahnya, dalam 1 tahun terakhir. Lima hari terakhir belum dipakai karena belum terkonfirmasi.
              </Formula>
              <Formula term="Zona">
                Titik balik yang berjarak kurang dari 1,5% digabung. Zona di atas harga penutupan disebut area harga pernah
                tertahan, di bawahnya area harga pernah memantul. Ditampilkan paling banyak 3 zona di tiap sisi.
              </Formula>
              <Formula term="Jumlah lot di kalkulator">
                Yang terkecil antara lot yang terbeli dengan modal, dan lot yang membuat rugi di batas rugi tidak melebihi
                persen modal yang kamu isi. Biaya beli 0,15% dan jual 0,25% ikut dihitung.
              </Formula>
              <Formula term="Seberapa sering terjadi">
                Untuk setiap hari dalam 1 tahun terakhir: kalau membeli di harga penutupan hari itu, apakah dalam 20 hari
                bursa berikutnya harga sempat turun sedalam batas rugi atau naik setinggi target. Ini statistik masa lalu,
                bukan peluang ke depan.
              </Formula>
            </dl>
          </section>

          <section id="backtest" aria-labelledby="h-backtest">
            <h2 id="h-backtest" className="text-2xl">
              Backtest
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                Sinyal dihitung dari harga penutupan hari ini, transaksi dijalankan di harga pembukaan hari bursa
                berikutnya. Aturan ini mencegah simulasi memakai informasi yang belum ada saat keputusan diambil.
              </li>
              <li>Indikator memakai 1 tahun data sebelum tanggal mulai, supaya sinyal bisa muncul sejak hari pertama.</li>
              <li>
                MA Cross membeli saat rata-rata cepat memotong ke atas rata-rata lambat, dan menjual saat memotong ke
                bawah. RSI membeli saat RSI di bawah batas beli dan menjual saat di atas batas jual.
              </li>
              <li>
                Satu posisi pada satu waktu, masuk semua atau keluar semua, tanpa short selling. Pembelian per lot (100
                lembar). Sisa uang tetap menjadi kas.
              </li>
              <li>
                Biaya default: beli 0,15%, jual 0,25%. Posisi yang masih terbuka di akhir periode ditutup di harga
                penutupan terakhir dengan biaya jual.
              </li>
              <li>
                Pembanding &quot;beli lalu simpan&quot; membeli sebanyak mungkin lot di hari pertama dan menjual di hari
                terakhir, dengan biaya yang sama.
              </li>
              <li>Dividen, pajak dividen, dan slippage tidak dihitung.</li>
            </ul>
          </section>

          <section id="ai" aria-labelledby="h-ai">
            <h2 id="h-ai" className="text-2xl">
              Penjelasan AI
            </h2>
            <p className="mt-3">
              Kupas menghitung semua angka di server (harga, perubahan, posisi terhadap rata-rata, RSI, MACD, volume,
              jarak ke harga tertinggi dan terendah 52 minggu). Model Gemini hanya menerima angka itu dan menuliskannya
              dalam bahasa sehari-hari. AI dilarang memberi rekomendasi beli, jual, atau tahan, dan dilarang memprediksi
              harga.
            </p>
            <p className="mt-3">
              Penjelasan dibuat sekali per saham per tanggal data, lalu disimpan untuk semua pengunjung. Setiap
              penjelasan diakhiri kalimat: &quot;{AI_CLOSING}&quot;
            </p>
            <p className="mt-3 text-ink-soft">
              AI tetap bisa keliru dalam merangkai kalimat. Bandingkan dengan grafik dan statistik di halaman yang sama.
            </p>
          </section>

          <section id="disclaimer" aria-labelledby="h-disclaimer" className="border-t-2 border-ink pt-4">
            <h2 id="h-disclaimer" className="text-2xl">
              Disclaimer
            </h2>
            <p className="mt-3 font-semibold">{DISCLAIMER_SHORT}</p>
            <p className="mt-3">
              Informasi di Kupas disediakan untuk belajar. Kupas tidak memberi saran untuk membeli, menjual, atau menahan
              saham apa pun, dan tidak terdaftar sebagai penasihat investasi. Hasil backtest adalah simulasi data masa lalu
              dan tidak menjamin hasil di masa depan. Data bisa terlambat, tidak lengkap, atau keliru. Lakukan riset sendiri
              dan pertimbangkan risiko sebelum mengambil keputusan investasi.
            </p>
            <Link href="/saham" className="btn btn-secondary mt-6">
              Lihat daftar saham
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

function Formula({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="py-3">
      <dt className="font-semibold">{term}</dt>
      <dd className="mt-1 text-ink-soft">{children}</dd>
    </div>
  );
}
