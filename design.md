# Kupas: Website Analisis Saham Indonesia dengan AI

Dokumen spesifikasi proyek portofolio. Nama "Kupas" masih nama sementara. Versi ini untuk pengerjaan 12 jam. Rencana lama 6 hari ada di `arsip/rencana-6-hari/`.

> Pembaruan: cakupan diperluas ke semua saham BEI (bagian 21) dan harga sementara selama jam bursa (bagian 20). Kalau ada yang bertentangan, bagian 20 dan 21 yang berlaku.

---

## 1. Ringkasan produk

**Masalah:** investor ritel pemula sering beli saham karena ikut-ikutan. Aplikasi analisis yang ada penuh istilah teknis, dan pemula tidak punya cara gampang buat menguji apakah sebuah strategi pernah berhasil di masa lalu.

**Solusi:** website analisis saham LQ45 yang:
1. Menampilkan grafik harga dengan indikator teknikal.
2. Menjelaskan kondisi saham pakai bahasa sehari-hari lewat AI.
3. Menguji strategi trading dengan data historis (backtest), dan hasilnya bisa di-share lewat link.

**Batasan:** Kupas adalah alat analisis dan edukasi. Kupas **tidak memberi rekomendasi beli atau jual**. Keterangan ini wajib tampil di footer semua halaman dan di akhir setiap penjelasan AI.

**Pembeda dari Stockbit, RTI, dan TradingView:** penjelasan AI dalam bahasa sehari-hari dan backtest yang gampang dipakai pemula.

---

## 2. Cakupan

### Versi pertama (12 jam)
- Data harian saham LQ45 10 tahun, diperbarui otomatis tiap sore
- Halaman daftar saham dan halaman detail dengan grafik plus indikator
- Penjelasan AI per saham, tanpa login, di-cache per tanggal data
- Backtest dua jenis strategi, dengan hasil yang bisa di-share lewat link
- Landing page, halaman "Tentang", unit test logika inti, CI, dan deploy

### Ditunda (urutan prioritas kalau dilanjutkan)
1. Screener manual
2. Login (Google dulu, magic link butuh SMTP sendiri karena pengirim bawaan Supabase hanya mengirim ke anggota tim project)
3. Watchlist dan portofolio, termasuk perbandingan dengan IHSG
4. Screener kalimat biasa dengan AI, beserta set evaluasi
5. Penjelasan hasil backtest oleh AI
6. Batas pemakaian AI per user
7. Mode gelap
8. Notifikasi harga, ekstraksi laporan keuangan PDF, ringkasan berita, backtest aturan gabungan

Spesifikasi lengkap fitur-fitur ini ada di `arsip/rencana-6-hari/`.

### Tidak dikerjakan
- Harga realtime per detik (data berlisensi)
- Broker summary, order book, dan arus dana asing (tidak tersedia gratis)
- Sinyal beli atau jual

---

## 3. Stack

| Bagian | Pilihan | Alasan |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | Frontend dan backend dalam satu proyek |
| Styling | Tailwind CSS dengan komponen kecil buatan sendiri | Arah visual Kupas (bagian 19) butuh tampilan sendiri. Komponen bawaan shadcn/ui dan ikon Lucide memberi tampilan generik, dan kebutuhan komponennya hanya tombol, input, dan tabel. |
| Grafik | TradingView Lightweight Charts | Gratis, open source, wajib mencantumkan atribusi TradingView. Dipakai untuk candlestick dan kurva ekuitas, jadi tidak perlu library grafik kedua. |
| Grafik mini | SVG polyline buatan sendiri | Ringan untuk 45 baris tabel |
| Database | Supabase (PostgreSQL) | Gratis, ada Row Level Security |
| Validasi | Zod | Validasi input API |
| AI | Gemini API (`gemini-3.5-flash-lite`, bisa diganti lewat `GEMINI_MODEL`) lewat SDK `@google/genai` | Free tier Flash-Lite jauh lebih longgar dari Flash (sekitar 500 vs 20 request per hari per project). Angka pastinya cek di AI Studio. |
| Testing | Vitest | Unit test logika inti |
| Deploy | Vercel (Hobby) | Gratis untuk proyek non-komersial |
| Cron | Vercel Cron Jobs | Sekali sehari di paket Hobby, cukup untuk data harian |
| CI | GitHub Actions | Lint, typecheck, test di setiap push |

---

## 4. Arsitektur

```
                       ┌────────────────────────────┐
  Yahoo Finance  ───►  │ /api/cron/daily-prices     │  (Vercel Cron, 17.00 WIB, Senin–Jumat)
  (tidak resmi)        │  - ambil harga 1 bulan     │
                       │  - upsert ke daily_prices  │
                       │  - hitung stock_snapshots  │
                       │  - revalidate cache Next   │
                       └─────────────┬──────────────┘
                                     ▼
                       ┌────────────────────────────┐
                       │ Supabase PostgreSQL        │
                       └─────────────┬──────────────┘
                                     ▼
  Browser  ◄──────►  Next.js (Server Components, Route Handlers)
                                     │
                                     ▼
                              Gemini API (AI)
```

Prinsip penting:
- **Yahoo Finance hanya dipanggil oleh server.** Data harian dibaca dari database sendiri, karena endpoint Yahoo tidak resmi dan bisa berubah atau diblokir. Satu-satunya pengecualian adalah harga sementara selama jam bursa (bagian 20), yang disimpan sementara 60 detik di server.
- **AI tidak pernah menghitung angka.** Semua angka dihitung di server, lalu AI hanya menjelaskan angka yang diberikan. Ini mencegah AI mengarang angka.
- **Tanpa login.** Semua tabel hanya ditulis server lewat service role key. Browser hanya membaca data publik.

---

## 5. Sumber data

### Harga saham
- Endpoint: `https://query1.finance.yahoo.com/v8/finance/chart/{TICKER}.JK?range={range}&interval=1d`
- Data yang diambil: `timestamp`, `open`, `high`, `low`, `close`, `volume`
- Sudah dites dan berjalan untuk `BBCA.JK` (data 10 tahun tersedia)
- `timestamp` diubah ke tanggal zona WIB (`Asia/Jakarta`), bukan UTC.
- Baris dengan nilai `null` di salah satu kolom dilewati.
- Kalau request ditolak, tambahkan header `User-Agent` seperti browser biasa.
- Kalau Yahoo mati, website tetap jalan dengan data terakhir di database. Tampilkan "Data per [tanggal]".

### Daftar saham LQ45
- Ambil dari pengumuman resmi IDX untuk periode terbaru. Daftar LQ45 diperbarui tiap 6 bulan.
- Simpan sebagai file seed `data/lq45.json` berisi `ticker`, `name`, `sector`, ditambah `period` (contoh: "Februari–Juli 2027") di level atas file.
- Catat periode LQ45 yang dipakai di halaman "Tentang".
- Saham yang keluar dari LQ45 tidak dihapus dari tabel `stocks`, karena mungkin dipakai link backtest yang sudah dibagikan. Saham itu ditandai `is_lq45 = false`, tetap diperbarui cron, dan tetap punya halaman detail. Halaman `/saham` hanya menampilkan saham dengan `is_lq45 = true`.

---

## 6. Skema database

```sql
-- Data saham
create table stocks (
  ticker      text primary key,          -- contoh: 'BBCA'
  name        text not null,
  sector      text not null,
  is_lq45     boolean not null default true,
  updated_at  timestamptz not null default now()
);

create table daily_prices (
  ticker  text not null references stocks(ticker),
  date    date not null,                 -- tanggal zona WIB
  open    numeric not null,
  high    numeric not null,
  low     numeric not null,
  close   numeric not null,
  volume  bigint not null,
  primary key (ticker, date)
);

-- Ringkasan indikator terbaru per saham, untuk halaman daftar dan prompt AI
create table stock_snapshots (
  ticker         text primary key references stocks(ticker),
  date           date not null,
  close          numeric not null,
  change_1d_pct  numeric,
  change_1m_pct  numeric,
  change_1y_pct  numeric,
  sma20          numeric,
  sma50          numeric,
  sma200         numeric,
  rsi14          numeric,
  macd           numeric,
  macd_signal    numeric,
  volume         bigint,
  volume_avg20   numeric,
  high_52w       numeric,
  low_52w        numeric,
  sparkline      numeric[],              -- harga penutupan 22 hari bursa terakhir
  updated_at     timestamptz not null default now()
);

create table backtests (
  id          uuid primary key default gen_random_uuid(),
  ticker      text not null references stocks(ticker),
  strategy    jsonb not null,
  params      jsonb not null,            -- modal, biaya, periode
  start_date  date not null,
  end_date    date not null,
  result      jsonb not null,
  created_at  timestamptz not null default now()
);

create table ai_cache (
  key         text primary key,          -- contoh: 'explain:BBCA:2027-03-15'
  response    text not null,
  created_at  timestamptz not null default now()
);
```

`sparkline` disimpan di snapshot supaya halaman `/saham` cukup membaca 45 baris, tanpa query ke `daily_prices`.

### Row Level Security
RLS aktif di semua tabel.
- `stocks`, `daily_prices`, `stock_snapshots`, `backtests`: semua orang boleh `select`. Tidak ada kebijakan `insert`, `update`, atau `delete`, jadi tulis hanya bisa lewat service role key di server.
- `ai_cache`: tidak ada kebijakan sama sekali, jadi hanya server yang bisa baca dan tulis.

### Batas 1.000 baris Supabase
Supabase mengembalikan maksimal 1.000 baris per query tanpa error. Grafik 5 tahun (sekitar 1.250 baris) dan data backtest (sampai sekitar 1.500 baris) melewati batas ini. Semua query ke `daily_prices` lewat satu helper `getPrices(ticker, from, to)` di `lib/data/prices.ts` yang membaca per halaman dengan `.range()` sampai habis.

---

## 7. Pipeline data

### Backfill (dijalankan dari laptop)
- Script `scripts/backfill.ts`, dijalankan dengan `npm run backfill`
- Isi tabel `stocks` dari `data/lq45.json`. Ticker di file diberi `is_lq45 = true`, ticker lama yang tidak ada lagi di file diberi `is_lq45 = false`.
- Ambil data 10 tahun (`range=10y`) untuk tiap ticker, lalu upsert ke `daily_prices` per batch 1.000 baris.
- Hitung `stock_snapshots`.
- Jeda sekitar 500 ms antar request supaya tidak membebani Yahoo.
- Data 10 tahun dipakai supaya backtest 5 tahun punya data pemanasan untuk MA 200. Totalnya sekitar 115 ribu baris, aman untuk paket gratis Supabase.

### Cron harian
- Endpoint: `GET /api/cron/daily-prices`, dengan `export const maxDuration = 300`
- Jadwal di `vercel.json`:
  ```json
  { "crons": [{ "path": "/api/cron/daily-prices", "schedule": "0 10 * * 1-5" }] }
  ```
  `0 10 * * 1-5` artinya jam 10.00 UTC, atau 17.00 WIB, Senin–Jumat. Di paket Hobby, waktu eksekusi bisa meleset ke kapan saja dalam jam tersebut.
- Keamanan: tolak request kalau header `Authorization` tidak sama dengan `Bearer ${CRON_SECRET}`.
- Proses: ambil `range=1mo` untuk setiap ticker di tabel `stocks` dengan maksimal 5 request paralel, upsert ke `daily_prices`, hitung ulang `stock_snapshots`, lalu panggil `revalidateTag("prices")`. Rentang 1 bulan menutup celah kalau cron sempat gagal beberapa hari.
- **Idempoten:** kalau cron jalan dua kali atau hari itu bursa libur, hasilnya tetap benar, karena upsert pakai primary key `(ticker, date)`.
- Kegagalan satu ticker tidak boleh menghentikan ticker lain. Response JSON berisi `{ updated: string[], failed: { ticker, reason }[] }`, dan ticker yang gagal dicatat di log.
- **Deteksi stock split:** harga dari Yahoo sudah disesuaikan dengan stock split, tapi data lama di database tidak ikut berubah. Bandingkan harga penutupan dari Yahoo dengan tanggal yang sama di database. Kalau selisihnya lebih dari 1%, ambil ulang data 10 tahun untuk ticker itu dan timpa semua datanya.
- Logika inti dipisah ke `lib/data/update-prices.ts`, supaya bisa juga dijalankan dari script `npm run update-prices` kalau Yahoo memblokir IP Vercel (lihat bagian 18).

### Perawatan manual
| Kapan | Tugas |
|---|---|
| Tiap 6 bulan, saat IDX mengumumkan daftar LQ45 baru | Perbarui `data/lq45.json`, lalu jalankan `npm run backfill`. |
| Sesekali, atau kalau ada laporan error | Cek log cron di dashboard Vercel |
| Kalau Google menghentikan model Gemini yang dipakai | Ganti nama model di `lib/ai/client.ts` |

---

## 8. Indikator dan snapshot

Indikator ditulis sendiri di `lib/indicators/` sebagai fungsi murni, tanpa library, dan dilengkapi unit test. Ini bahan cerita di interview.

| Indikator | Rumus |
|---|---|
| SMA(n) | Rata-rata harga penutupan n hari terakhir |
| EMA(n) | `EMA_t = close_t × k + EMA_(t−1) × (1 − k)`, dengan `k = 2 / (n + 1)`. Nilai awal = SMA(n). |
| RSI(n) | Metode Wilder. Rata-rata kenaikan dan penurunan awal = rata-rata sederhana n perubahan pertama, lalu `avg_t = (avg_(t−1) × (n − 1) + nilai_t) / n`. `RSI = 100 − 100 / (1 + avgGain / avgLoss)`. Kalau avgLoss = 0, RSI = 100. |
| MACD | `EMA(12) − EMA(26)`. Garis sinyal = EMA(9) dari MACD, dihitung mulai dari nilai MACD pertama yang tidak `null`. Histogram = MACD − sinyal. |
| Bollinger Bands | Tengah = SMA(20). Atas/bawah = tengah ± 2 × standar deviasi populasi 20 hari. |

Aturan umum:
- Input: array harga yang sudah urut dari tanggal lama ke baru.
- Output: array dengan panjang sama. Isi `null` untuk periode yang datanya belum cukup.
- Unit test membandingkan hasil dengan nilai acuan yang dihitung manual atau dari TradingView untuk satu saham dan tanggal tertentu.

### Definisi snapshot
Dihitung di `lib/data/snapshots.ts` dari data harian saham itu. "Hari" di sini berarti hari bursa (baris di `daily_prices`).

| Kolom | Definisi |
|---|---|
| `change_1d_pct` | `(close_t / close_(t−1) − 1) × 100` |
| `change_1m_pct` | dibanding close 21 hari bursa sebelumnya |
| `change_1y_pct` | dibanding close 252 hari bursa sebelumnya |
| `volume_avg20` | rata-rata volume 20 hari terakhir, termasuk hari ini |
| `high_52w`, `low_52w` | nilai tertinggi kolom `high` dan terendah kolom `low` dalam 252 hari terakhir |
| `sparkline` | close 22 hari terakhir |

Kalau datanya belum cukup (misalnya saham baru IPO), kolom diisi `null` dan tampil sebagai "–".

---

## 9. Mesin backtest

Lokasi: `lib/backtest/`. Fungsi murni, tidak mengakses database.

### Strategi yang didukung
```ts
type Strategy =
  | { type: "ma_cross"; fast: number; slow: number }
  | { type: "rsi"; period: number; buyBelow: number; sellAbove: number };
```

### Aturan simulasi
- **Sinyal dihitung dari harga penutupan hari ke-t, transaksi dieksekusi di harga pembukaan hari ke-t+1.** Ini mencegah *look-ahead bias* (memakai informasi yang belum ada saat keputusan diambil). Siapkan unit test khusus untuk aturan ini.
- **Pemanasan:** server mengambil data mulai 1 tahun sebelum tanggal mulai. Indikator dihitung dari seluruh data itu, tetapi sinyal dan transaksi hanya terjadi di dalam periode.
- **MA Cross** memakai SMA dan butuh persilangan nyata: beli kalau `fast_(t−1) ≤ slow_(t−1)` dan `fast_t > slow_t`, jual kalau sebaliknya. Kalau di awal periode MA cepat sudah di atas MA lambat, tunggu persilangan berikutnya.
- **RSI** memakai level: saat tidak punya posisi, beli kalau `RSI_t < buyBelow`. Saat punya posisi, jual kalau `RSI_t > sellAbove`.
- Sinyal di hari terakhir periode diabaikan, karena tidak ada hari berikutnya untuk eksekusi.
- Hanya satu posisi pada satu waktu: masuk semua atau keluar semua, tanpa short selling.
- Pembelian dalam satuan lot (100 lembar): `lot = floor(kas / (open × 100 × (1 + biayaBeli)))`. Sisa uang tetap jadi kas. Kalau tidak cukup untuk 1 lot, sinyal beli diabaikan.
- Kalau masih punya posisi di akhir periode, posisi ditutup di harga penutupan hari terakhir dengan biaya jual, dan dihitung sebagai transaksi.
- **Beli lalu simpan** memakai aturan yang sama: beli sebanyak mungkin lot di harga pembukaan hari pertama periode dengan biaya beli, lalu jual di harga penutupan hari terakhir dengan biaya jual.
- Kurva ekuitas dihitung setiap hari dari `kas + lot × 100 × close_t`.

### Rumus hasil
- `totalReturnPct = (finalValue / modal − 1) × 100`
- `cagrPct = ((finalValue / modal) ^ (365,25 / jumlahHariKalender) − 1) × 100`
- `maxDrawdownPct`: penurunan terbesar kurva ekuitas dari puncak sebelumnya, dalam persen (angka negatif atau 0)
- `winRatePct`: persentase transaksi dengan `returnPct > 0`. Bernilai `null` kalau tidak ada transaksi.
- `returnPct` per transaksi sudah termasuk biaya beli dan jual.

### Hasil
```ts
type BacktestResult = {
  finalValue: number;
  totalReturnPct: number;
  cagrPct: number;
  maxDrawdownPct: number;
  tradeCount: number;
  winRatePct: number | null;
  buyAndHoldReturnPct: number;
  equityCurve: { date: string; value: number; buyAndHold: number }[];
  trades: { entryDate: string; entryPrice: number; exitDate: string; exitPrice: number; lots: number; returnPct: number; closedAtEnd: boolean }[];
};
```

### Validasi input
Divalidasi Zod di `POST /api/backtest`. Pesan error dikembalikan per kolom supaya form bisa menandai kolom yang salah.

| Input | Aturan | Default |
|---|---|---|
| `ticker` | Ada di tabel `stocks` | – |
| `fast`, `slow` (MA Cross) | Bilangan bulat 5–200, `fast < slow` | 20, 50 |
| `period` (RSI) | Bilangan bulat 2–50 | 14 |
| `buyBelow`, `sellAbove` (RSI) | Angka 1–99, `buyBelow < sellAbove` | 30, 70 |
| `startDate`, `endDate` | `startDate < endDate`, rentang maksimal 5 tahun, `startDate` minimal 1 tahun setelah data pertama saham itu, `endDate` paling lambat tanggal data | 3 tahun terakhir |
| Modal awal | Rp1.000.000–Rp10.000.000.000, dan cukup untuk membeli 1 lot di harga pembukaan hari pertama | Rp10.000.000 |
| Biaya beli, biaya jual | 0–1% | 0,15%, 0,25% |

---

## 10. Penjelasan saham oleh AI

Semua panggilan AI lewat server. API key tidak pernah dikirim ke browser.

### Alur
1. Halaman `/saham/[ticker]` (Server Component) membaca `ai_cache` dengan key `explain:{ticker}:{tanggal data}` lewat admin client. Kalau ada, teks langsung tampil di panel.
2. Kalau belum ada, panel menampilkan tombol "Jelaskan saham ini".
3. Tombol memanggil `POST /api/ai/explain` dengan body `{ ticker }`. Endpoint ini:
   - memvalidasi ticker,
   - mengecek cache lagi dan langsung mengembalikan teks cache kalau sudah ada,
   - menyiapkan fakta dari `stock_snapshots`,
   - memanggil Gemini secara streaming dan meneruskan teksnya ke browser,
   - menambahkan kalimat penutup "Ini penjelasan edukatif, bukan rekomendasi investasi." di akhir stream,
   - menyimpan teks lengkap ke `ai_cache` hanya kalau stream selesai tanpa error.

Karena cache per saham per tanggal data, AI dipanggil paling banyak sekitar 45 kali per hari. Angka ini masih di bawah kuota gratis Flash-Lite, jadi versi ini tidak butuh batas per user atau login.

### Fakta yang dikirim ke AI (JSON)
Kode dan nama saham, sektor, tanggal data, harga terakhir, perubahan 1 hari/1 bulan/1 tahun, posisi harga terhadap SMA20/50/200 dalam persen, RSI(14), MACD dan garis sinyal, volume dibanding rata-rata 20 hari, dan jarak ke harga tertinggi/terendah 52 minggu dalam persen. Nilai `null` dikirim sebagai `null` dan AI diminta tidak membahasnya.

### Aturan prompt (`lib/ai/prompts.ts`)
- Jelaskan dalam 3–5 paragraf pendek berbahasa Indonesia sehari-hari, untuk pemula.
- Dilarang memberi rekomendasi beli, jual, atau tahan, dan dilarang memprediksi harga.
- Hanya boleh memakai angka yang diberikan dalam input.
- Jangan menulis kalimat disclaimer, karena server yang menambahkannya.

### Penanganan error
- Gemini mengembalikan 429 atau error lain: endpoint mengembalikan `{ "error": { "code": "AI_UNAVAILABLE", "message": "Penjelasan AI sedang tidak tersedia. Coba lagi nanti." } }` dan panel menampilkan pesan itu tanpa merusak halaman.
- Kuota harian Gemini di-reset tengah malam waktu Pacific (sekitar 14.00–15.00 WIB).

---

## 11. Halaman

| Rute | Isi |
|---|---|
| `/` | Landing page: masalah, cuplikan tiga fitur, tombol ke `/saham` dan `/backtest`, disclaimer |
| `/saham` | Tabel saham LQ45 (`is_lq45 = true`): harga, perubahan, grafik mini 1 bulan, RSI. Bisa diurutkan dan dicari di sisi browser. |
| `/saham/[ticker]` | Grafik candlestick dengan tombol indikator (SMA, Bollinger, RSI, MACD), pilihan rentang waktu, statistik ringkas, panel penjelasan AI, tombol "Backtest saham ini" |
| `/backtest` | Pilih saham, strategi, parameter, periode, modal, dan biaya. Setelah dijalankan, browser diarahkan ke `/backtest/[id]`. |
| `/backtest/[id]` | Kartu statistik, kurva ekuitas vs beli lalu simpan, tabel transaksi, tombol "Bagikan", metadata Open Graph |
| `/tentang` | Sumber data, metodologi indikator dan backtest, periode LQ45, disclaimer lengkap |

Semua halaman harus nyaman dipakai di HP. Setiap rute data punya `loading.tsx` dan `error.tsx`.

Grafik di `/saham/[ticker]` memuat data 5 tahun plus 200 hari bursa pemanasan sekali saja, lalu pergantian rentang waktu hanya mengubah area tampilan grafik di browser. Indikator dihitung di browser dengan modul yang sama dari `lib/indicators/`.

---

## 12. API

| Method | Endpoint | Fungsi | Pengaman |
|---|---|---|---|
| GET | `/api/cron/daily-prices` | Update data harian | `CRON_SECRET` |
| POST | `/api/backtest` | Jalankan backtest, simpan hasil, kembalikan `{ id }` | Validasi Zod |
| POST | `/api/ai/explain` | Penjelasan saham (streaming), cache dicek dulu | Validasi Zod, cache |
| GET | `/api/live?tickers=...` | Harga sementara untuk baris yang terlihat di `/saham` (bagian 20, 21) | Validasi kode, cache 60 detik |
| GET | `/api/live/[ticker]` | Harga sementara satu saham (bagian 20) | Validasi kode, cache 60 detik |
| GET | `/api/cron/daily-prices/[0-3]` | Update data harian per giliran (bagian 21) | `CRON_SECRET` |

Data harga untuk grafik dibaca langsung oleh Server Component, jadi tidak perlu endpoint terpisah.

Semua input divalidasi Zod. Format error seragam:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "fast": "MA cepat harus lebih kecil dari MA lambat" } } }
```
`fields` hanya ada untuk error validasi.

---

## 13. Struktur folder

```
app/
  page.tsx                         (landing)
  saham/page.tsx
  saham/[ticker]/page.tsx          (+ not-found.tsx)
  backtest/page.tsx
  backtest/[id]/page.tsx           (+ not-found.tsx)
  tentang/page.tsx
  error.tsx, not-found.tsx
  api/
    cron/daily-prices/route.ts
    backtest/route.ts
    ai/explain/route.ts
components/
  charts/        (candlestick-chart, equity-curve, sparkline, static-line)
  stock/         (stock-table, stock-stats, change)
  backtest/      (backtest-form, share-button)
  ai/            (ai-explain-panel)
  site-nav.tsx, nav-links.tsx, data-date.tsx
lib/
  indicators/    (sma.ts, ema.ts, rsi.ts, macd.ts, bollinger.ts, index.ts)
  backtest/      (engine.ts, strategies.ts, metrics.ts, schema.ts, labels.ts, types.ts)
  data/          (yahoo.ts, prices.ts, snapshots.ts, snapshot-row.ts, update-prices.ts, queries.ts, landing.ts)
  ai/            (client.ts, prompts.ts, cache.ts)
  supabase/      (server.ts dengan anon key, admin.ts dengan service role)
  format.ts      (format Rupiah, persen, tanggal)
  api.ts, copy.ts, rsi-zone.ts
data/lq45.json
scripts/backfill.ts
scripts/update-prices.ts
supabase/migrations/
tests/           (indicators.test.ts, backtest.test.ts, format.test.ts)
.github/workflows/ci.yml
vercel.json
```

Proyek memakai Next.js 16 dengan Cache Components. Fungsi baca data di `lib/data/queries.ts` memakai `"use cache"` dengan `cacheTag("prices")`, dan bagian yang dibaca per request (cache penjelasan AI) dibungkus `<Suspense>`.

Helper `lib/format.ts` memakai `Intl.NumberFormat("id-ID")`, lalu menghapus spasi setelah "Rp", karena hasil bawaannya `Rp 5.975`.

---

## 14. Environment variables

Variabel untuk notifikasi browser (VAPID) dijelaskan di bagian 23.

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=          # untuk URL absolut di link share dan Open Graph
SUPABASE_SERVICE_ROLE_KEY=     # hanya di server, jangan pernah diawali NEXT_PUBLIC_
GEMINI_API_KEY=                # hanya di server
CRON_SECRET=
```

Simpan di `.env.local` saat development dan di pengaturan Environment Variables Vercel saat production. Jangan commit file `.env*` (kecuali `.env.example`) ke GitHub.

---

## 15. Kualitas

- **Unit test (Vitest):** semua indikator, mesin backtest (look-ahead bias, pembelian per lot, biaya transaksi, penurunan terdalam, beli lalu simpan), dan format angka.
- **GitHub Actions:** `lint`, `typecheck`, dan `test` di setiap push dan pull request.
- **Penanganan error:** setiap halaman punya tampilan loading dan error. Kalau data kosong, tampilkan pesan yang jelas.
- **Performa:** data halaman `/saham` dan `/saham/[ticker]` di-cache dengan tag `prices` dan divalidasi ulang setelah cron selesai.
- **Atribusi:** logo atau link TradingView di grafik, dan sumber data di halaman "Tentang".

---

## 16. Rencana kerja 12 jam

Deploy dilakukan di jam pertama, supaya masalah yang hanya muncul di Vercel (Yahoo memblokir IP server, environment variables, cron) ketahuan lebih awal.

| Jam | Target | Selesai kalau |
|---|---|---|
| 0–1 | Setup Next.js, shadcn, Supabase, migrasi skema, `.env`, deploy kerangka ke Vercel | Halaman kosong live di Vercel dan bisa membaca Supabase |
| 1–3 | Pengambil data Yahoo, seed LQ45, modul indikator dan test-nya, snapshot, backfill 10 tahun, endpoint cron | Data ada di Supabase dan cron sukses dipanggil manual di URL Vercel |
| 3–5,5 | Layout, `/saham`, `/saham/[ticker]` dengan grafik dan indikator | Grafik dan indikator tampil benar di HP dan laptop |
| 5,5–8 | Mesin backtest dan test-nya, `POST /api/backtest`, `/backtest`, `/backtest/[id]` | Backtest MA Cross dan RSI jalan, link share bisa dibuka di browser lain |
| 8–10 | Penjelasan saham oleh AI | Penjelasan tampil streaming, tersimpan di cache, dan langsung tampil saat halaman dibuka ulang |
| 10–11 | Landing page, `/tentang`, cek tampilan HP | Semua halaman rapi di lebar 360 px |
| 11–12 | GitHub Actions, README, cek cron production, cadangan waktu | CI hijau, README lengkap, website live |

Kalau waktu molor, potong dengan urutan ini:
1. Landing page diganti hero singkat di atas tabel `/saham`.
2. Indikator Bollinger dan MACD di grafik (SMA dan RSI tetap ada).
3. README dipersingkat, diagram arsitektur pakai blok teks di bagian 4.

Data, grafik, backtest dengan share, dan penjelasan AI adalah inti produk dan tidak dipotong.

---

## 17. Bahan portofolio

- **README:** masalah, demo GIF, fitur, diagram arsitektur, keputusan teknis (lihat di bawah), cara menjalankan, disclaimer.
- **Video demo 60–90 detik (opsional):** buka saham → lihat penjelasan AI → jalankan backtest → share hasil.
- **Keputusan teknis yang bisa diceritakan waktu interview:**
  1. Kenapa Yahoo hanya dipanggil oleh cron (endpoint tidak resmi, ketahanan, batas request).
  2. Kenapa AI tidak boleh menghitung angka (mencegah halusinasi).
  3. Cara mencegah look-ahead bias di backtest, dan kenapa butuh data pemanasan.
  4. Kenapa cron dibuat idempoten.
  5. Kenapa cache per saham per tanggal data cukup untuk menjaga kuota AI tanpa login.
  6. Kenapa semua di Next.js, bukan backend terpisah (batasan serverless Vercel dan biaya hosting).

---

## 18. Risiko

| Risiko | Penanganan |
|---|---|
| Yahoo memblokir request dari IP Vercel | Ketahuan di jam pertama karena deploy lebih awal. Cadangan: jalankan `npm run update-prices` dari GitHub Actions terjadwal atau dari laptop. |
| Endpoint Yahoo berubah | Data tetap dari database. Tampilkan tanggal data. Parser terpisah di `lib/data/yahoo.ts`. |
| Kuota gratis Gemini habis | Cache per saham per tanggal data, model Flash-Lite, pesan error yang ramah |
| Banyak pengunjung menekan tombol penjelasan untuk saham yang sama sebelum cache tersimpan | Beberapa panggilan AI dobel. Masih aman karena jumlah saham terbatas. |
| Tabel `backtests` membengkak karena setiap backtest disimpan | Ukuran `result` terbatas (maksimal 5 tahun, sekitar 1.250 titik kurva ekuitas). Pantau ukuran database di dashboard Supabase. |
| Supabase gratis di-pause karena tidak aktif | Cron harian menulis ke database. Cek status di dashboard. |
| Cron Hobby meleset waktunya | Tidak masalah untuk data harian, karena cron idempoten |
| Dianggap memberi nasihat investasi | Disclaimer di semua halaman, aturan larangan di prompt, kalimat penutup ditambahkan server |

---

## 19. Arah visual

UI dibangun dengan aturan [anti-slop](https://github.com/miqdadbadjuber/anti-slop) sebagai filter. Bagian ini adalah arah desainnya.

**Design Read:** aplikasi edukasi analisis saham untuk investor ritel pemula di Indonesia, dengan gaya halaman koran keuangan yang sedang dibaca dan dicoret stabilo. Dial: ENERGY 2 / RHYTHM 2 / MOTION 1.

**Ide:** "mengupas" berarti membuka lapis demi lapis. Kupas tampil seperti halaman analisis di koran bisnis: kolom bergaris, judul serif, angka tabular, dan satu coretan stabilo di angka atau kalimat terpenting di setiap layar.

### Token

| Token | Nilai | Alasan |
|---|---|---|
| `--paper` | `#F7F4EC` | Latar kertas koran yang hangat. Membedakan Kupas dari aplikasi trading yang serba gelap. |
| `--surface` | `#FFFDF8` | Permukaan grafik dan tabel, sedikit lebih terang dari kertas supaya data terbaca. |
| `--ink` | `#1D1B16` | Tinta utama untuk teks, tombol utama, dan garis grafik netral. |
| `--ink-soft` | `#5B564B` | Teks sekunder. Kontras sekitar 6,8:1 di atas `--paper`. |
| `--rule` | `#DDD6C6` | Garis pemisah kolom, pengganti kotak dan bayangan. |
| `--stabilo` | `#F2C230` | Satu-satunya aksen. Hanya dipakai sebagai latar coretan di belakang teks tinta. |
| `--up` / `--down` | `#17663F` / `#B42318` | Warna naik/turun sesuai kebiasaan bursa Indonesia. Selalu disertai tanda `+`/`-`, jadi tidak bergantung pada warna saja. |

Palet inti: kertas dan tinta, ditambah stabilo sebagai aksen. Hijau dan merah adalah warna data, bukan dekorasi.

### Tipografi
- **Newsreader** untuk judul dan teks penjelasan AI. Serif yang dirancang untuk membaca di layar, cocok dengan suara "kolom analisis".
- **IBM Plex Sans** untuk UI, tabel, dan angka. Punya angka tabular (`tnum`) sehingga kolom harga rata kanan dengan rapi.
- Tanpa font monospace dan tanpa label huruf kapital berjarak lebar.

### Aturan komponen
- Pengelompokan memakai garis dan whitespace, bukan kartu bertumpuk. Tidak ada bayangan.
- Radius kecil (3 px) di tombol dan input, 0 di panel. Tidak ada bentuk pil.
- Motif identitas: coretan stabilo, dipakai di frasa utama landing page, penanda menu aktif, harga terakhir di halaman detail, dan return utama di hasil backtest.
- Tidak ada ikon dekoratif. Arah perubahan ditunjukkan dengan tanda `+`/`-` dan warna.
- Gerak: hanya transisi hover dan fokus (MOTION 1). Tidak ada animasi berulang.
- Tema terang tetap, tanpa mode gelap. Alasannya identitas kertas koran dan produk yang berbasis bacaan. Ini juga mengikuti pemotongan cakupan di bagian 2.
- Logo berupa nama "Kupas" dalam Newsreader, sampai ada logo resmi.

---

## 20. Harga sementara selama jam bursa

Harga realtime BEI butuh lisensi berbayar. Kupas memakai pilihan gratis terdekat: harga dari Yahoo Finance yang, menurut [daftar bursa Yahoo](https://help.yahoo.com/kb/SLN2310.html), tertunda 10 menit untuk saham BEI (`.JK`).

### Alur
1. `GET /api/live?tickers=...` (baris yang terlihat di `/saham`) memakai endpoint spark Yahoo, 15 saham per request.
2. `GET /api/live/[ticker]` (halaman detail) memakai endpoint chart `range=1d&interval=5m` untuk harga, open/high/low hari ini, dan volume.
3. Hasil disimpan 60 detik lewat `"use cache"` (`lib/data/live-cache.ts`), ditambah header `Cache-Control: public, s-maxage=60` untuk CDN Vercel.
4. Browser (`components/live/use-live-quotes.ts`) mengambil sekali saat halaman dibuka, lalu setiap 60 detik selama jam bursa. Di luar jam bursa dan saat tab tidak terlihat, browser tidak memanggil server.
5. Harga sementara dipakai kalau bursa sedang buka, atau kalau tanggalnya lebih baru dari data penutupan di database (antara bursa tutup dan cron pukul 17.00 WIB).
6. Bursa dianggap buka kalau jam WIB berada di 08.55–16.30 hari kerja **dan** harga terakhir dari hari ini. Aturan kedua menangani hari libur bursa.

### Yang tidak berubah
- Tabel `daily_prices` dan `stock_snapshots` hanya ditulis cron.
- Indikator, statistik, penjelasan AI, dan backtest memakai harga penutupan.
- Candle hari ini di grafik hanya ditimpa di browser dengan `series.update()`, tanpa membangun ulang grafik, sehingga zoom pengguna tidak hilang.

### Risiko
| Risiko | Penanganan |
|---|---|
| Yahoo memblokir karena request bertambah | Cache 60 detik per kelompok 15 saham. Kalau semua kelompok dilihat bersamaan, maksimal sekitar 60 request per menit; dalam pemakaian biasa jauh lebih sedikit. Kalau gagal, halaman tetap menampilkan harga penutupan. |
| Pengguna mengira harga ini realtime | Label jam data dan "tertunda sekitar 10 menit" selalu tampil di samping harga. |

---

## 21. Semua saham BEI

Versi pertama hanya memuat LQ45. Sekarang Kupas memuat semua saham yang tercatat di BEI. Bagian ini mengalahkan bagian lain yang masih menyebut "45 saham".

### Daftar saham
- `data/stocks.json` berisi kode, nama, sektor, sub-sektor, papan pencatatan, dan tanggal pencatatan semua saham dari situs BEI (945 saham per 29 Desember 2026).
- Situs BEI dilindungi Cloudflare, jadi daftar ini diunduh lewat browser lalu diubah dengan `node scripts/build-stock-list.mjs <folder>`. Langkahnya ditulis di bagian atas script itu. Perbarui setiap ada IPO atau delisting yang ingin dimasukkan, lalu jalankan `npm run backfill -- --missing`.
- `data/lq45.json` tetap dipakai untuk label LQ45 dan filter "LQ45 saja".
- Kolom baru di `stocks`: `sub_sector`, `board`, `listing_date`, `is_listed`, `first_date`. Saham yang hilang dari daftar BEI diberi `is_listed = false`.
- Saham yang tidak punya data di Yahoo (28 saham per 29 Desember 2026, umumnya disuspensi atau baru tercatat) tidak tampil di daftar. Halaman daftar menyebut jumlahnya.

### Data harga
- LQ45 disimpan 10 tahun, saham lain 5 tahun. Totalnya sekitar 990 ribu baris dan 101 MB, aman di bawah batas 500 MB Supabase gratis.
- Karena butuh 1 tahun pemanasan, backtest saham di luar LQ45 paling panjang sekitar 4 tahun. Validasi tanggal mulai sudah menangani ini.
- Cron dibagi 4 giliran (`/api/cron/daily-prices/0` sampai `/3`), masing-masing sekitar 230 saham dengan 8 request paralel. Di lokal tiap giliran selesai dalam 5 sampai 12 detik.
- Saham yang tidak punya transaksi dalam 1 bulan terakhir tidak dianggap gagal. Saham tanpa data sama sekali tidak diproses cron.

### Halaman `/saham`
- Urutan awal dari rata-rata nilai transaksi 20 hari terbesar, karena saham yang ramai lebih relevan untuk pemula.
- Pencarian, filter sektor, tombol "LQ45 saja", dan 50 baris per tampilan dengan tombol "Tampilkan 50 saham lagi".
- Harga sementara (bagian 20) hanya diminta untuk baris yang sedang terlihat. Server membagi semua saham ke kelompok tetap berisi 15 kode, dan tiap kelompok disimpan 60 detik, sehingga pengunjung yang melihat baris yang sama memakai hasil yang sama.

### Halaman detail
Peringatan tampil kalau:
- rata-rata nilai transaksi 20 hari di bawah Rp1 miliar,
- saham ada di Papan Pemantauan Khusus,
- data terakhir lebih dari 5 hari lebih tua dari data pasar terbaru (biasanya saham disuspensi).

### AI
Cache per saham per tanggal tidak lagi cukup membatasi kuota, karena jumlah saham ratusan. Tabel `ai_daily_usage` dan fungsi `take_ai_quota` membatasi penjelasan baru per hari untuk seluruh website (default 400, `AI_DAILY_LIMIT`).

---

## 22. Peta level harga dan kalkulator rencana

Pengguna ingin tahu "harus entry di area berapa". Kupas tidak menjawab itu, karena [POJK No. 6 Tahun 2026](https://www.idnfinancials.com/news/65144/ojk-rilis-aturan-financial-influencer-akun-pelanggar-bisa-diblokir?sl=en) mewajibkan izin penasihat investasi untuk rekomendasi produk pasar modal tertentu. Kupas memberi angka objektif dan alat hitung, dan angka rencana diisi pengguna sendiri.

### Peta level harga (`lib/levels.ts`)
- Level tunggal: tertinggi/terendah 52 minggu (kolom high/low 252 hari bursa), SMA 20/50/200, pita atas/bawah Bollinger 20 hari.
- Titik balik: bar yang high-nya tertinggi (atau low-nya terendah) di antara 5 bar sebelum dan 5 bar sesudahnya, dalam 252 hari bursa terakhir. Bar di 5 hari terakhir belum terkonfirmasi, jadi tidak dipakai.
- Titik balik yang berjarak kurang dari 1,5% digabung menjadi zona. Zona di atas harga penutupan disebut "area harga pernah tertahan" (resistance), di bawahnya "area harga pernah memantul" (support). Diambil 3 zona per sisi, diurutkan dari jumlah sentuhan terbanyak, lalu yang terdekat.
- Ditampilkan sebagai tangga dari harga tertinggi ke terendah, dengan harga penutupan terakhir di tengah.

### Kalkulator rencana (`lib/trade-plan.ts`)
- Jumlah lot = yang terkecil dari dua batas: lot yang terbeli dengan modal, dan lot yang membuat rugi di batas rugi tidak melebihi persen modal yang diisi. Biaya beli 0,15% dan jual 0,25% ikut dihitung.
- Frekuensi historis: untuk setiap hari dalam 252 hari bursa terakhir, apakah dalam 20 hari bursa berikutnya low sempat menyentuh harga penutupan × (1 − jarak batas rugi), dan high sempat menyentuh harga penutupan × (1 + jarak target).
- Fraksi harga BEI: kurang dari Rp200 kelipatan Rp1, Rp200 sampai di bawah Rp500 kelipatan Rp2, Rp500 sampai di bawah Rp2.000 kelipatan Rp5, Rp2.000 sampai di bawah Rp5.000 kelipatan Rp10, Rp5.000 ke atas kelipatan Rp25.
- Semua dihitung di browser dari 300 bar terakhir, tanpa request tambahan.

---

## 23. Fundamental, berita, akun, notifikasi harga, dan screener

### Fundamental
- Sumber: endpoint `quoteSummary` Yahoo Finance (modul summaryDetail, defaultKeyStatistics, financialData, incomeStatementHistory). Endpoint ini butuh cookie dari `fc.yahoo.com` dan crumb dari `/v1/test/getcrumb`, diambil sekali per proses (`lib/data/fundamentals.ts`). Situs BEI tidak dipakai karena dilindungi Cloudflare.
- Tabel `fundamentals`: satu baris per saham, laba bersih per tahun disimpan sebagai JSON. Dibaca publik, ditulis service role.
- Pembaruan: `/api/cron/fundamentals/[shard]` setiap Sabtu 02.00 UTC dalam 4 shard, 6 request paralel per shard. Setelah selesai memanggil `revalidateTag("fundamentals")`. Untuk mengisi dari laptop: `npm run fundamentals`.

### Berita
- Sumber: RSS pencarian Google News, kueri `("KODE" OR "nama pendek") saham`, bahasa Indonesia. Disimpan 1 jam untuk berita terbaru dan 1 hari untuk berita di sekitar tanggal tertentu.
- Pergerakan terbesar: perubahan harian absolut terbesar dalam 20 hari bursa terakhir, kalau minimal 4%. Berita dicari dari 3 hari sebelum sampai 1 hari sesudah tanggal itu.
- Yang ditampilkan hanya judul, media, tanggal, dan link. Isi artikel tidak diambil.

### Akun
- Supabase Auth dengan email dan kata sandi. Konfirmasi email dimatikan (`mailer_autoconfirm`), karena pengirim email bawaan Supabase hanya mengirim ke anggota tim project. Kalau nanti memakai SMTP sendiri, konfirmasi bisa dinyalakan lagi.
- Sesi disimpan di browser (`lib/supabase/browser.ts`, `storageKey: "kupas-auth"`). Semua data akun dibaca dan ditulis langsung dari browser dengan anon key, dan keamanannya dijaga RLS `user_id = auth.uid()`. Halaman server tidak membaca data akun, jadi tidak perlu cookie sesi.
- Tabel `watchlists`, `holdings`, `price_alerts`, `push_subscriptions`. Trigger `enforce_user_row_limit` membatasi 200, 200, 100, dan 10 baris per pengguna.
- Hapus akun: `POST /api/akun/hapus` dengan bearer token sesi. Server memverifikasi token, lalu menghapus user dengan service role. Data akun ikut terhapus lewat `on delete cascade`.

### Notifikasi harga
- `lib/alerts.ts` dipanggil di akhir cron harga harian. Notifikasi yang belum terpicu dicocokkan dengan candle sejak tanggal pemasangan (`lib/alert-rule.ts`). Yang terpicu diisi `triggered_at` dan `triggered_price` oleh service role. Role authenticated tidak punya hak UPDATE di `price_alerts`.
- Web Push memakai VAPID (`web-push`) dan service worker `public/sw.js`. Langganan yang dijawab 404 atau 410 oleh layanan push dihapus.
- Env: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Buat dengan `npx web-push generate-vapid-keys`. Tanpa env ini, tombol notifikasi browser diganti keterangan, dan notifikasi yang terpicu hanya tampil di halaman Akun.
- `app/manifest.ts` membuat Kupas bisa dipasang ke layar utama, syarat Web Push di iPhone.

### Screener
- `/screener` memuat semua saham beserta snapshot dan fundamental sekali (`getScreenerData`, di-cache dengan tag prices dan fundamentals), lalu menyaring di browser dengan fungsi murni `lib/screener.ts`. Sekitar 900 baris cukup kecil untuk disaring di browser tanpa request tambahan.
- Contoh kriteria (`SCREENER_EXAMPLES`) diberi label bahan belajar cara menyaring, bukan saran saham.
