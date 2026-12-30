# Kupas

Website analisis saham Bursa Efek Indonesia untuk investor ritel pemula. Kupas menampilkan grafik dengan indikator teknikal, menjelaskan kondisi saham dalam bahasa sehari-hari lewat AI, dan menguji strategi trading dengan data harga masa lalu.

> Kupas adalah alat analisis dan edukasi, bukan rekomendasi investasi.

## Masalah

Banyak investor pemula membeli saham karena ramai dibicarakan. Aplikasi analisis yang ada penuh istilah teknis, dan pemula tidak punya cara mudah untuk mengecek apakah sebuah strategi pernah berhasil di masa lalu.

## Demo

Demo live: [kupas-plum.vercel.app](https://kupas-plum.vercel.app)

| Beranda | Detail saham |
|---|---|
| ![Beranda Kupas](docs/screenshots/beranda.png) | ![Detail saham BBCA](docs/screenshots/detail-saham.png) |

| Hasil backtest | Detail saham di HP (360 px) |
|---|---|
| ![Hasil backtest MA Cross](docs/screenshots/hasil-backtest.png) | ![Detail saham di HP](docs/screenshots/detail-saham-hp.png) |

Tangkapan layar diambil dari build produksi lokal dengan data asli per 29 Desember 2026.

## Fitur

- **Daftar saham BEI** (`/saham`): 917 dari 945 saham tercatat (sisanya tidak punya data di sumber harga). Harga terakhir, perubahan harian, grafik mini 1 bulan, nilai transaksi rata-rata, dan RSI 14. Bisa dicari, disaring per sektor atau LQ45, dan diurutkan.
- **Detail saham** (`/saham/[kode]`): grafik candlestick dan volume, rentang 1 bulan sampai 5 tahun, indikator SMA 20/50/200, Bollinger Bands, RSI 14, dan MACD 12/26/9, plus statistik ringkas.
- **Peta level harga dan kalkulator rencana** (di halaman detail): level 52 minggu, SMA, Bollinger, dan zona harga yang pernah memantul atau tertahan dalam setahun terakhir. Kalkulator menghitung jumlah lot, rugi, untung, rasio untung dibanding rugi, dan seberapa sering pergerakan sebesar itu terjadi dari angka yang diisi pengguna sendiri. Kupas tidak menyarankan area beli atau jual, karena itu butuh izin penasihat investasi (POJK No. 6 Tahun 2026).
- **Fundamental** (di halaman detail): laba bersih per tahun, PER, PBV, dividend yield, ROE, rasio utang, pendapatan, dan kapitalisasi pasar dari Yahoo Finance, diperbarui setiap Sabtu.
- **Kenapa harganya bergerak?** (di halaman detail): berita terbaru dari Google News (judul, media, tanggal, link), plus pergerakan harian terbesar 20 hari terakhir kalau minimal 4% dan berita di sekitar tanggal itu.
- **Screener** (`/screener`): saring semua saham dengan sektor, LQ45, nilai transaksi, harga, perubahan harga, RSI, posisi terhadap SMA 50 dan 200, jarak dari tertinggi 52 minggu, PER, PBV, dividend yield, ROE, dan laba positif.
- **Akun** (`/masuk`, `/akun`): daftar dengan email dan kata sandi. Watchlist, portofolio dengan untung atau rugi dari harga penutupan terakhir, dan notifikasi harga yang diperiksa setiap sore setelah bursa tutup, bisa dikirim sebagai notifikasi browser (Web Push).
- **Penjelasan AI**: 3 sampai 5 paragraf bahasa sehari-hari, tampil bertahap (streaming), disimpan per saham per tanggal data sehingga pengunjung berikutnya langsung membacanya.
- **Backtest** (`/backtest`): strategi MA Cross dan RSI, pembelian per lot, biaya broker, dibandingkan dengan beli lalu simpan. Hasilnya punya link sendiri (`/backtest/[id]`) dengan metadata Open Graph.
- **Pembaruan otomatis**: cron harian pukul 17.00 WIB mengambil data terbaru dan menyegarkan cache halaman.
- **Harga sementara selama jam bursa**: harga di `/saham` dan halaman detail, termasuk candle hari ini, diperbarui setiap menit dari Yahoo Finance. Datanya tertunda sekitar 10 menit dan selalu diberi label jam. Harga realtime BEI butuh lisensi berbayar, jadi Kupas memakai pilihan gratis terdekat.

## Arsitektur

```
                       ┌────────────────────────────┐
  Yahoo Finance  ───►  │ /api/cron/daily-prices     │  Vercel Cron, 17.00 WIB, Senin–Jumat
  (tidak resmi)        │  ambil 1 bulan terakhir    │
                       │  upsert daily_prices       │
                       │  hitung stock_snapshots    │
                       │  revalidateTag("prices")   │
                       └─────────────┬──────────────┘
                                     ▼
                       ┌────────────────────────────┐
                       │ Supabase PostgreSQL + RLS  │
                       └─────────────┬──────────────┘
                                     ▼
  Browser  ◄──────►  Next.js 16 (Cache Components, Route Handlers)
                                     │
                                     ▼
                         Gemini API (Flash-Lite)
```

Spesifikasi lengkap ada di [`requirements.md`](requirements.md), [`design.md`](design.md), dan [`tasks.md`](tasks.md).

## Keputusan teknis

1. **Data harian dari database sendiri.** Endpoint Yahoo tidak resmi dan bisa berubah atau diblokir, jadi data harian hanya diambil oleh cron dan disimpan. Kalau Yahoo bermasalah, website tetap jalan dengan data terakhir. Harga sementara selama jam bursa diambil server dan disimpan 60 detik, supaya Yahoo dipanggil paling banyak sekitar 4 kali per menit seramai apa pun pengunjungnya.
2. **AI tidak menghitung angka.** Server menghitung semua indikator, lalu AI hanya menerima angka dalam JSON dan menceritakannya. Kalimat disclaimer di akhir penjelasan ditambahkan server, bukan diserahkan ke model.
3. **Tidak ada look-ahead bias.** Sinyal backtest memakai harga penutupan hari ke-t, transaksi dijalankan di harga pembukaan hari ke-t+1. Indikator memakai 1 tahun data pemanasan sebelum tanggal mulai, karena itu data disimpan 10 tahun. Aturan ini punya unit test sendiri.
4. **Cron idempoten.** Upsert memakai primary key `(ticker, date)`, jadi cron yang jalan dua kali atau di hari libur tetap menghasilkan data yang sama. Kalau harga lama berbeda lebih dari 1% dari Yahoo (tanda stock split), data 10 tahun saham itu diambil ulang.
5. **Kuota AI dijaga cache dan batas harian, bukan login.** Penjelasan dibuat paling banyak sekali per saham per tanggal data dan disimpan untuk semua pengunjung. Karena sahamnya ratusan, ada juga batas penjelasan baru per hari untuk seluruh website (default 400) supaya tetap di dalam kuota gratis Gemini Flash-Lite.
6. **Semua di Next.js.** Frontend dan backend satu proyek di Vercel Hobby, tanpa server terpisah. Semua tabel memakai Row Level Security. Data pasar hanya bisa dibaca dari browser dan ditulis lewat service role key di server. Data akun (watchlist, portofolio, notifikasi) hanya bisa dibaca dan diubah pemiliknya, dan tanda notifikasi terpicu hanya bisa ditulis server.
7. **Indikator ditulis sendiri.** SMA, EMA, RSI Wilder, MACD, dan Bollinger Bands ada di `lib/indicators/` sebagai fungsi murni dan diuji dengan nilai acuan hitungan manual.

## Cara menjalankan

Kebutuhan: Node.js 22, Docker (untuk Supabase lokal).

```bash
npm install
npx supabase start          # Supabase lokal, catat URL dan key yang tampil
npx supabase migration up   # buat tabel dan RLS
cp .env.example .env.local  # isi URL, key, CRON_SECRET, dan GEMINI_API_KEY
npm run backfill            # isi daftar saham BEI, data 10 tahun LQ45 dan 5 tahun saham lain (sekitar 4 menit)
npm run dev                 # http://localhost:3000
```

Perintah lain:

| Perintah | Fungsi |
|---|---|
| `npm test` | Unit test indikator, mesin backtest, validasi, format angka, screener, notifikasi harga |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate tipe rute Next.js lalu `tsc --noEmit` |
| `npm run update-prices` | Pembaruan harian dari laptop, cadangan kalau Yahoo memblokir IP Vercel |
| `npm run fundamentals` | Isi atau perbarui data fundamental semua saham |
| `npm run backfill -- BBCA` | Ambil ulang data penuh untuk saham tertentu |
| `npm run backfill -- --missing` | Ambil data untuk saham yang belum punya data, misalnya setelah memperbarui `data/stocks.json` |

Memanggil cron secara manual:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/daily-prices
```

### Deploy ke Vercel

1. Buat project Supabase, lalu jalankan `npx supabase link` dan `npx supabase db push` untuk membuat tabel.
2. Import repository ini di Vercel. Isi environment variables sesuai `.env.example`, dengan `NEXT_PUBLIC_SITE_URL` berisi domain Vercel.
3. Isi `.env.local` dengan URL dan key project Supabase production, lalu jalankan `npm run backfill`.
4. Panggil `/api/cron/daily-prices/0` sampai `/3` sekali dengan header `Authorization`, lalu cek log di dashboard Vercel. Empat jadwal cron harga (satu per giliran) dan empat jadwal cron fundamental sudah ada di `vercel.json`.
5. Jalankan `npm run fundamentals` sekali untuk mengisi data fundamental.
6. Di Supabase Auth, isi Site URL dengan domain Vercel. Kalau belum memakai SMTP sendiri, matikan konfirmasi email, karena pengirim bawaan Supabase hanya mengirim ke anggota tim project.
7. Untuk notifikasi browser, buat kunci dengan `npx web-push generate-vapid-keys` lalu isi `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VAPID_SUBJECT` di Vercel.

## Disclaimer

Kupas adalah alat analisis dan edukasi, bukan rekomendasi investasi. Kupas tidak memberi saran untuk membeli, menjual, atau menahan saham apa pun. Hasil backtest adalah simulasi data masa lalu dan tidak menjamin hasil di masa depan. Data harga berasal dari endpoint Yahoo Finance yang tidak resmi dan bisa terlambat atau keliru. Grafik memakai [TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/).
