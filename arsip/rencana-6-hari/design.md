# Kupas: Website Analisis Saham Indonesia dengan AI

Dokumen spesifikasi proyek portofolio. Nama "Kupas" masih nama sementara.

---

## 1. Ringkasan produk

**Masalah:** investor ritel pemula sering beli saham karena ikut-ikutan. Aplikasi analisis yang ada penuh istilah teknis, dan pemula tidak punya cara gampang buat menguji apakah sebuah strategi pernah berhasil di masa lalu.

**Solusi:** website analisis saham LQ45 yang:
1. Menampilkan grafik harga dengan indikator teknikal.
2. Menjelaskan kondisi grafik pakai bahasa sehari-hari lewat AI.
3. Menguji strategi trading dengan data historis (backtest).
4. Menyaring saham pakai filter atau kalimat biasa (screener).
5. Mencatat portofolio pribadi dan membandingkannya dengan IHSG.

**Batasan:** Kupas adalah alat analisis dan edukasi. Kupas **tidak memberi rekomendasi beli atau jual**. Keterangan ini wajib tampil di footer semua halaman dan di setiap jawaban teks AI.

**Pembeda dari Stockbit, RTI, dan TradingView:** penjelasan AI dalam bahasa sehari-hari dan backtest yang gampang dipakai pemula.

---

## 2. Cakupan

### Versi pertama (6 hari)
- Data harian saham LQ45 dan IHSG, diperbarui otomatis tiap sore
- Halaman daftar saham dan halaman detail dengan grafik plus indikator
- Penjelasan AI untuk grafik
- Backtest dua jenis strategi, dengan hasil yang bisa di-share lewat link
- Screener dengan filter manual dan input kalimat biasa lewat AI
- Login, watchlist, dan portofolio
- Testing untuk logika inti, CI, dan deploy

### Tahap berikutnya (kalau masih ada waktu dan kredit)
- Notifikasi harga target lewat email
- Ekstraksi laporan keuangan PDF dengan AI (fitur "Kupas" asli)
- Ringkasan berita per saham dari RSS ANTARA
- Backtest dengan aturan gabungan (beberapa kondisi sekaligus)

### Tidak dikerjakan
- Harga realtime per detik (data berlisensi)
- Broker summary, order book, dan arus dana asing (tidak tersedia gratis)
- Sinyal beli atau jual

---

## 3. Stack

| Bagian | Pilihan | Alasan |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | Frontend dan backend dalam satu proyek |
| Styling | Tailwind CSS + shadcn/ui | Cepat dan rapi |
| Grafik harga | TradingView Lightweight Charts | Gratis, open source, wajib mencantumkan atribusi TradingView |
| Grafik lain | Recharts | Untuk donut alokasi dan kurva ekuitas |
| Database + login | Supabase (PostgreSQL + Auth) | Gratis, ada Row Level Security |
| Validasi | Zod | Validasi input API dan output AI |
| AI | Gemini API (model Flash) lewat SDK `@google/genai` | Ada free tier dan output JSON terstruktur |
| Testing | Vitest | Unit test logika inti |
| Deploy | Vercel (Hobby) | Gratis untuk proyek non-komersial |
| Cron | Vercel Cron Jobs | Sekali sehari di paket Hobby, cukup untuk data harian |
| CI | GitHub Actions | Lint, typecheck, test di setiap push |

---

## 4. Arsitektur

```
                       ┌────────────────────────────┐
  Yahoo Finance  ───►  │ /api/cron/daily-prices     │  (Vercel Cron, 17.00 WIB, Senin–Jumat)
  (tidak resmi)        │  - ambil harga 5 hari      │
                       │  - upsert ke daily_prices  │
                       │  - hitung stock_snapshots  │
                       └─────────────┬──────────────┘
                                     ▼
                       ┌────────────────────────────┐
                       │ Supabase PostgreSQL        │
                       └─────────────┬──────────────┘
                                     ▼
  Browser  ◄──────►  Next.js (Server Components, Route Handlers, Server Actions)
                                     │
                                     ▼
                              Gemini API (AI)
```

Prinsip penting:
- **Yahoo Finance hanya dipanggil oleh cron dan script backfill.** Halaman website selalu membaca dari database sendiri, karena endpoint Yahoo tidak resmi dan bisa berubah atau diblokir.
- **AI tidak pernah menghitung angka.** Semua angka (indikator, hasil backtest) dihitung di server, lalu AI hanya menjelaskan angka yang diberikan. Ini mencegah AI mengarang angka.
- **AI tidak pernah menulis query database.** Untuk screener, AI hanya menghasilkan JSON filter yang divalidasi Zod, lalu server yang membuat query.

---

## 5. Sumber data

### Harga saham
- Endpoint: `https://query1.finance.yahoo.com/v8/finance/chart/{TICKER}.JK?range={range}&interval=1d`
- IHSG: ticker `^JKSE` (di URL ditulis `%5EJKSE`)
- Data yang diambil: `timestamp`, `open`, `high`, `low`, `close`, `volume`
- Sudah dites dan berjalan untuk `BBCA.JK` dan `^JKSE` (data 10 tahun tersedia)
- Kalau request ditolak, tambahkan header `User-Agent` seperti browser biasa
- Kalau Yahoo mati, website tetap jalan dengan data terakhir di database. Tampilkan "Data per [tanggal]".

### Daftar saham LQ45
- Ambil dari pengumuman resmi IDX untuk periode terbaru. Daftar LQ45 diperbarui tiap 6 bulan.
- Simpan sebagai file seed `data/lq45.json` berisi `ticker`, `name`, `sector`.
- Catat periode LQ45 yang dipakai di halaman "Tentang".
- Saham yang keluar dari LQ45 tidak dihapus dari tabel `stocks`, karena mungkin masih ada di watchlist atau portofolio user. Saham itu ditandai `is_lq45 = false`, tetap diperbarui cron, dan tetap punya halaman detail. Halaman `/saham` dan screener hanya menampilkan saham dengan `is_lq45 = true`.

---

## 6. Skema database

```sql
-- Data saham (dibaca publik, ditulis hanya oleh server)
create table stocks (
  ticker      text primary key,          -- contoh: 'BBCA'
  name        text not null,
  sector      text not null,
  is_index    boolean not null default false,  -- true untuk IHSG
  is_lq45     boolean not null default true,   -- false untuk saham yang sudah keluar dari LQ45 dan untuk IHSG
  updated_at  timestamptz not null default now()
);

create table daily_prices (
  ticker  text not null references stocks(ticker),
  date    date not null,
  open    numeric not null,
  high    numeric not null,
  low     numeric not null,
  close   numeric not null,
  volume  bigint not null,
  primary key (ticker, date)
);

-- Ringkasan indikator terbaru per saham, untuk screener dan halaman daftar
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
  updated_at     timestamptz not null default now()
);

-- Data user
create table watchlists (
  user_id     uuid not null references auth.users(id) on delete cascade,
  ticker      text not null references stocks(ticker),
  created_at  timestamptz not null default now(),
  primary key (user_id, ticker)
);

create table holdings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  ticker      text not null references stocks(ticker),
  lots        integer not null check (lots > 0),   -- 1 lot = 100 lembar
  avg_price   numeric not null check (avg_price > 0),
  created_at  timestamptz not null default now(),
  unique (user_id, ticker)
);

create table backtests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete set null,
  ticker      text not null references stocks(ticker),
  strategy    jsonb not null,
  start_date  date not null,
  end_date    date not null,
  result      jsonb not null,
  is_public   boolean not null default true,   -- untuk link share
  created_at  timestamptz not null default now()
);

-- Pembatasan dan cache AI
create table ai_usage (
  user_id  uuid not null references auth.users(id) on delete cascade,
  date     date not null,                -- tanggal dalam zona WIB (Asia/Jakarta)
  count    integer not null default 0,
  primary key (user_id, date)
);

create table ai_cache (
  key         text primary key,     -- contoh: 'explain:BBCA:2026-12-24'
  response    text not null,
  created_at  timestamptz not null default now()
);
```

### Row Level Security
- `stocks`, `daily_prices`, `stock_snapshots`: semua orang boleh `select`. Tulis hanya lewat service role key di server.
- `watchlists`, `holdings`: user hanya boleh baca dan tulis baris dengan `user_id = auth.uid()`.
- `ai_usage`: user hanya boleh `select` baris dengan `user_id = auth.uid()`. Tulis hanya lewat service role key di server, supaya user tidak bisa me-reset hitungannya sendiri.
- `backtests`: semua orang boleh baca kalau `is_public = true`. Pemilik boleh baca dan hapus miliknya. Insert hanya lewat server, termasuk untuk backtest anonim (`user_id = null`).
- `ai_cache`: hanya server.

---

## 7. Pipeline data

### Backfill (sekali, dijalankan dari laptop)
- Script `scripts/backfill.ts`, dijalankan dengan `npm run backfill`
- Isi tabel `stocks` dari `data/lq45.json` ditambah IHSG. Ticker di file diberi `is_lq45 = true`, ticker lama yang tidak ada lagi di file diberi `is_lq45 = false`.
- Ambil data 5 tahun (`range=5y`) untuk tiap ticker, lalu upsert ke `daily_prices`
- Hitung `stock_snapshots`
- Jeda sekitar 500 ms antar request supaya tidak membebani Yahoo

### Cron harian
- Endpoint: `GET /api/cron/daily-prices`
- Jadwal di `vercel.json`:
  ```json
  { "crons": [{ "path": "/api/cron/daily-prices", "schedule": "0 10 * * 1-5" }] }
  ```
  `0 10 * * 1-5` artinya jam 10.00 UTC, atau 17.00 WIB, Senin–Jumat. Di paket Hobby, waktu eksekusi bisa meleset ke kapan saja dalam jam tersebut.
- Keamanan: tolak request kalau header `Authorization` tidak sama dengan `Bearer ${CRON_SECRET}`.
- Proses: ambil `range=5d` untuk setiap ticker di tabel `stocks` (LQ45 saat ini, saham yang sudah keluar dari LQ45, dan IHSG) dengan maksimal 5 request paralel, upsert ke `daily_prices`, lalu hitung ulang `stock_snapshots`.
- **Idempoten:** kalau cron jalan dua kali atau hari itu bursa libur, hasilnya tetap benar, karena upsert pakai primary key `(ticker, date)`.
- Kegagalan satu ticker tidak boleh menghentikan ticker lain. Catat ticker yang gagal di log dan di response JSON.
- **Deteksi stock split:** harga dari Yahoo sudah disesuaikan dengan stock split, tapi data lama di database tidak ikut berubah. Saat cron mengambil data 5 hari, bandingkan harga penutupan di tanggal yang sudah ada di database. Kalau selisihnya lebih dari 1%, ambil ulang data 5 tahun untuk ticker itu dan timpa semua datanya.

### Perawatan manual
| Kapan | Tugas |
|---|---|
| Tiap 6 bulan, saat IDX mengumumkan daftar LQ45 baru | Perbarui `data/lq45.json`, lalu jalankan `npm run backfill`. Script mengambil data 5 tahun untuk saham yang baru masuk dan menandai saham yang keluar dengan `is_lq45 = false`. |
| Sesekali, atau kalau ada laporan error | Cek log cron di dashboard Vercel |
| Kalau Google menghentikan model Gemini yang dipakai | Ganti nama model di `lib/ai/client.ts` |

---

## 8. Indikator teknikal

Ditulis sendiri di `lib/indicators/` sebagai fungsi murni, tanpa library, dan dilengkapi unit test. Ini bahan cerita di interview.

| Indikator | Rumus |
|---|---|
| SMA(n) | Rata-rata harga penutupan n hari terakhir |
| EMA(n) | `EMA_t = close_t × k + EMA_(t−1) × (1 − k)`, dengan `k = 2 / (n + 1)`. Nilai awal = SMA(n). |
| RSI(14) | Metode Wilder. Rata-rata kenaikan dan penurunan awal = rata-rata sederhana 14 hari, lalu `avg_t = (avg_(t−1) × 13 + nilai_t) / 14`. `RSI = 100 − 100 / (1 + avgGain / avgLoss)`. Kalau avgLoss = 0, RSI = 100. |
| MACD | `EMA(12) − EMA(26)`. Garis sinyal = EMA(9) dari MACD. Histogram = MACD − sinyal. |
| Bollinger Bands | Tengah = SMA(20). Atas/bawah = tengah ± 2 × standar deviasi populasi 20 hari. |

Aturan umum:
- Input: array harga yang sudah urut dari tanggal lama ke baru.
- Output: array dengan panjang sama. Isi `null` untuk periode yang datanya belum cukup.
- Unit test membandingkan hasil dengan nilai acuan yang dihitung manual atau dari TradingView untuk satu saham dan tanggal tertentu.

---

## 9. Mesin backtest

Lokasi: `lib/backtest/`. Fungsi murni, tidak mengakses database.

### Strategi yang didukung
```ts
type Strategy =
  | { type: "ma_cross"; fast: number; slow: number }          // beli saat MA cepat memotong ke atas MA lambat
  | { type: "rsi"; period: number; buyBelow: number; sellAbove: number };
```

### Aturan simulasi
- **Sinyal dihitung dari harga penutupan hari ke-t, transaksi dieksekusi di harga pembukaan hari ke-t+1.** Ini mencegah *look-ahead bias* (memakai informasi yang belum ada saat keputusan diambil). Siapkan unit test khusus untuk aturan ini.
- Modal awal default Rp10.000.000, bisa diubah user.
- Pembelian dalam satuan lot (100 lembar). Sisa uang yang tidak cukup untuk 1 lot tetap jadi kas.
- Hanya satu posisi pada satu waktu: masuk semua atau keluar semua, tanpa short selling.
- Biaya transaksi default: beli 0,15%, jual 0,25%. Angka ini kisaran umum broker di Indonesia, dan user bisa mengubahnya.
- Kalau masih punya posisi di akhir periode, posisi dihitung dengan harga penutupan terakhir.

### Validasi input
Divalidasi Zod di `POST /api/backtest`. Pesan error dikembalikan per kolom supaya form bisa menandai kolom yang salah.

| Input | Aturan | Default |
|---|---|---|
| `ticker` | Ada di tabel `stocks` dan bukan indeks | – |
| `fast`, `slow` (MA Cross) | Bilangan bulat 5–200, `fast < slow` | 20, 50 |
| `period` (RSI) | Bilangan bulat 2–50 | 14 |
| `buyBelow`, `sellAbove` (RSI) | Angka 1–99, `buyBelow < sellAbove` | 30, 70 |
| `startDate`, `endDate` | `startDate < endDate`, rentang maksimal 5 tahun, dalam rentang data yang tersedia | 3 tahun terakhir |
| Modal awal | Rp1.000.000–Rp10.000.000.000 | Rp10.000.000 |
| Biaya beli, biaya jual | 0–1% | 0,15%, 0,25% |

### Hasil
```ts
type BacktestResult = {
  finalValue: number;
  totalReturnPct: number;
  cagrPct: number;
  maxDrawdownPct: number;          // penurunan terdalam dari puncak nilai portofolio
  tradeCount: number;
  winRatePct: number;
  buyAndHoldReturnPct: number;     // pembanding: beli di hari pertama, simpan sampai akhir
  equityCurve: { date: string; value: number; buyAndHold: number }[];
  trades: { entryDate: string; entryPrice: number; exitDate: string; exitPrice: number; returnPct: number }[];
};
```

---

## 10. Fitur AI

Semua panggilan AI lewat server. API key tidak pernah dikirim ke browser.

### 10.1 Penjelasan grafik
- Server menyiapkan fakta: harga terakhir, perubahan 1 hari/1 bulan/1 tahun, posisi harga terhadap SMA20/50/200, RSI, MACD, dan jarak ke harga tertinggi/terendah 52 minggu.
- AI menerima fakta itu dalam JSON dan diminta menjelaskan dalam 3–5 paragraf pendek berbahasa Indonesia sehari-hari.
- Respons dikirim secara streaming.
- Cache per `ticker + tanggal data` di `ai_cache`, karena datanya hanya berubah sekali sehari.
- **Membaca cache tanpa login:** halaman `/saham/[ticker]` (Server Component) membaca `ai_cache` lewat admin client di server, lalu mengirim teksnya ke panel AI. Pengunjung tanpa login langsung melihat penjelasan kalau sudah ada di cache. Kalau belum ada, panel menampilkan ajakan login.
- `POST /api/ai/explain` tetap wajib login. Endpoint ini mengecek cache dulu. Kalau cache sudah ada, teks cache dikirim tanpa memanggil AI dan tanpa menambah `ai_usage`.

### 10.2 Screener dengan kalimat biasa
- Input: misalnya "saham bank yang RSI-nya di bawah 30".
- AI menghasilkan JSON dengan output terstruktur (response schema), lalu divalidasi Zod:
  ```ts
  type ScreenerField =
    | "rsi14" | "change_1d_pct" | "change_1m_pct" | "change_1y_pct" | "close_vs_sma50_pct"
    | "close_vs_sma200_pct" | "volume_vs_avg20" | "distance_from_high_52w_pct";

  type ScreenerFilter = {
    sectors?: string[];              // hanya sektor yang ada di data/lq45.json
    conditions: {                    // 0–10 kondisi
      field: ScreenerField;
      op: "<" | "<=" | ">" | ">=";
      value: number;
    }[];
    sortBy?: ScreenerField;
    sortOrder?: "asc" | "desc";      // default "asc"
    limit?: number;                  // bilangan bulat 1–45, default 45
  };
  ```
- `sortBy` dan `field` berupa enum supaya nilai dari AI tidak bisa dipakai untuk menyusupkan nama kolom lain ke query.
- Field turunan dihitung server dari `stock_snapshots`: `close_vs_sma50_pct = (close / sma50 − 1) × 100`, `close_vs_sma200_pct = (close / sma200 − 1) × 100`, `volume_vs_avg20 = volume / volume_avg20`, dan `distance_from_high_52w_pct = (close / high_52w − 1) × 100`.
- Screener hanya menyaring saham dengan `is_lq45 = true`.
- Kalau validasi gagal, tampilkan pesan dan biarkan user memakai filter manual.
- Tampilkan filter hasil terjemahan AI ke user, supaya user bisa mengecek dan mengeditnya.

### 10.3 Penjelasan hasil backtest
- AI menerima ringkasan `BacktestResult` (tanpa `equityCurve` lengkap) dan menjelaskan hasilnya, termasuk perbandingan dengan beli lalu simpan.

### Aturan untuk semua prompt AI
- Dilarang memberi rekomendasi beli, jual, atau tahan, dan dilarang memprediksi harga.
- Hanya boleh memakai angka yang diberikan dalam input.
- Setiap jawaban teks (penjelasan grafik dan penjelasan backtest) diakhiri: "Ini penjelasan edukatif, bukan rekomendasi investasi." Screener kalimat biasa dikecualikan karena outputnya JSON. Disclaimer tetap tampil di footer halaman screener.

### Pembatasan dan evaluasi
- Batas 30 panggilan AI per user per hari, dicatat di `ai_usage`. Tanggal memakai zona WIB, jadi batas di-reset pukul 00.00 WIB. Pesan batas habis menyebut jam reset ini.
- Hitungan ditambah oleh server lewat service role dengan satu query atomik (`insert ... on conflict (user_id, date) do update set count = ai_usage.count + 1 returning count`). Kalau hasilnya lebih dari 30, AI tidak dipanggil.
- Yang dihitung hanya panggilan yang benar-benar memanggil Gemini. Jawaban dari cache tidak dihitung.
- Pengunjung tanpa login hanya bisa melihat penjelasan yang sudah ada di cache.
- **Evaluasi screener:** file `evals/screener.json` berisi 30 kalimat beserta filter yang benar. Script `npm run eval` menghitung persentase yang cocok. Cantumkan hasilnya di README.

---

## 11. Halaman

| Rute | Isi |
|---|---|
| `/` | Landing page: masalah, demo singkat fitur, ajakan mencoba, disclaimer |
| `/saham` | Tabel saham LQ45 saat ini (`is_lq45 = true`): harga, perubahan, mini grafik 1 bulan, RSI. Bisa diurutkan dan dicari. |
| `/saham/[ticker]` | Grafik candlestick dengan tombol indikator (SMA, Bollinger, RSI, MACD), pilihan rentang waktu, statistik ringkas, panel penjelasan AI, tombol watchlist |
| `/screener` | Kolom input kalimat biasa, filter manual, tabel hasil |
| `/backtest` | Pilih saham, strategi, parameter, periode, dan modal. Hasil: kartu statistik, kurva ekuitas vs beli lalu simpan, tabel transaksi, penjelasan AI, tombol share |
| `/backtest/[id]` | Hasil backtest yang di-share, bisa dibuka tanpa login |
| `/portofolio` | Daftar saham yang dimiliki, untung/rugi belum terealisasi, donut alokasi per sektor, perbandingan dengan IHSG |
| `/watchlist` | Daftar pantauan |
| `/login` | Login dengan email (magic link) atau Google lewat Supabase Auth |
| `/tentang` | Sumber data, metodologi indikator dan backtest, periode LQ45, disclaimer lengkap |

Semua halaman harus nyaman dipakai di HP.

---

## 12. API

| Method | Endpoint | Fungsi | Login |
|---|---|---|---|
| GET | `/api/cron/daily-prices` | Update data harian | `CRON_SECRET` |
| GET | `/api/stocks/[ticker]/prices?range=1y` | Data harga untuk grafik | Tidak |
| POST | `/api/screener` | Jalankan filter JSON | Tidak |
| POST | `/api/backtest` | Jalankan backtest dan selalu simpan hasilnya. `user_id` diisi kalau user login, `null` kalau tidak. | Tidak |
| POST | `/api/ai/explain` | Penjelasan grafik (streaming). Cache dicek dulu. | Ya |
| POST | `/api/ai/screener` | Kalimat → filter JSON → hasil | Ya |
| POST | `/api/ai/explain-backtest` | Penjelasan hasil backtest (streaming) | Ya |

Watchlist dan portofolio memakai **Server Actions** dengan RLS Supabase, bukan endpoint terpisah. Kalau user menambah saham yang sudah ada di portofolionya (melanggar `unique (user_id, ticker)`), action mengembalikan pesan "Saham ini sudah ada di portofolio. Ubah data yang sudah ada." tanpa menimpa data.

Semua input divalidasi Zod. Format error seragam:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }
```

Endpoint backtest dibatasi sesuai tabel validasi di bagian 9.

---

## 13. Struktur folder

```
app/
  (marketing)/page.tsx
  saham/page.tsx
  saham/[ticker]/page.tsx
  screener/page.tsx
  backtest/page.tsx
  backtest/[id]/page.tsx
  portofolio/page.tsx
  watchlist/page.tsx
  login/page.tsx
  tentang/page.tsx
  api/
    cron/daily-prices/route.ts
    stocks/[ticker]/prices/route.ts
    screener/route.ts
    backtest/route.ts
    ai/explain/route.ts
    ai/screener/route.ts
    ai/explain-backtest/route.ts
components/
  charts/        (CandlestickChart, EquityCurve, AllocationDonut, Sparkline)
  stock/         (StockTable, StockStats)
  ai/            (AiExplainPanel)
  ui/            (komponen shadcn)
lib/
  indicators/    (sma.ts, ema.ts, rsi.ts, macd.ts, bollinger.ts, index.ts)
  backtest/      (engine.ts, strategies.ts, metrics.ts)
  screener/      (schema.ts, query.ts)
  data/          (yahoo.ts, snapshots.ts)
  ai/            (client.ts, prompts.ts, rate-limit.ts)
  supabase/      (server.ts, client.ts, admin.ts)
data/lq45.json
scripts/backfill.ts
evals/screener.json
scripts/eval-screener.ts
supabase/migrations/
tests/           (indicators.test.ts, backtest.test.ts, screener.test.ts)
vercel.json
```

---

## 14. Environment variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=     # hanya di server, jangan pernah diawali NEXT_PUBLIC_
GEMINI_API_KEY=                # hanya di server
CRON_SECRET=
```

Simpan di `.env.local` saat development dan di pengaturan Environment Variables Vercel saat production. Jangan commit file `.env*` ke GitHub.

---

## 15. Kualitas

- **Unit test (Vitest):** semua indikator, mesin backtest (termasuk tes look-ahead bias dan biaya transaksi), validasi filter screener.
- **GitHub Actions:** `lint`, `typecheck`, dan `test` di setiap push dan pull request.
- **Penanganan error:** setiap halaman punya tampilan loading dan error. Kalau data kosong, tampilkan pesan yang jelas.
- **Performa:** halaman `/saham` dan `/saham/[ticker]` memakai cache Next.js dan divalidasi ulang setelah cron selesai.
- **Atribusi:** logo atau link TradingView di grafik, dan sumber data di halaman "Tentang".

---

## 16. Rencana kerja 6 hari

Setiap hari = satu sesi Kiro yang fokus. Buka dokumen ini sebagai referensi di awal sesi.

| Hari | Target | Selesai kalau |
|---|---|---|
| 1 | Setup Next.js, Tailwind, shadcn, Supabase, migrasi skema, seed LQ45, script backfill, endpoint cron | Data 5 tahun LQ45 ada di Supabase, dan cron bisa dipanggil manual |
| 2 | Modul indikator dan test-nya, halaman `/saham` dan `/saham/[ticker]` dengan grafik | Grafik dan indikator tampil dengan benar di HP dan laptop |
| 3 | Mesin backtest dan test-nya, halaman `/backtest` dan `/backtest/[id]` | Backtest MA cross dan RSI jalan, hasil bisa di-share |
| 4 | Fitur AI: penjelasan grafik, screener kalimat biasa, penjelasan backtest, rate limit, cache, eval | Ketiga fitur AI jalan, dan skor eval tercatat |
| 5 | Login, watchlist, portofolio, halaman `/tentang` | User bisa login dan mengelola portofolio |
| 6 | Landing page, rapikan UI, GitHub Actions, deploy ke Vercel, README, video demo | Website live dan README lengkap |

Kalau ada hari yang molor, potong dari belakang: portofolio dulu, lalu screener AI. Grafik, backtest, dan penjelasan AI adalah inti produk.

---

## 17. Bahan portofolio

- **README:** masalah, demo GIF, fitur, diagram arsitektur, keputusan teknis (lihat di bawah), hasil eval, cara menjalankan, disclaimer.
- **Video demo 60–90 detik:** buka saham → lihat penjelasan AI → jalankan backtest → share hasil.
- **Keputusan teknis yang bisa diceritakan waktu interview:**
  1. Kenapa Yahoo hanya dipanggil oleh cron (endpoint tidak resmi, ketahanan, batas request).
  2. Kenapa AI tidak boleh menghitung angka atau menulis query (mencegah halusinasi dan celah keamanan).
  3. Cara mencegah look-ahead bias di backtest.
  4. Kenapa cron dibuat idempoten.
  5. Kenapa semua di Next.js, bukan Laravel terpisah (batasan serverless Vercel dan biaya hosting).
  6. Cara mengukur akurasi AI dengan evaluasi.

---

## 18. Risiko

| Risiko | Penanganan |
|---|---|
| Endpoint Yahoo berubah atau diblokir | Data tetap dari database. Tampilkan tanggal data terakhir. Siapkan parser yang mudah diganti di `lib/data/yahoo.ts`. |
| Kuota gratis Gemini habis | Cache, rate limit per user, dan pesan error yang ramah |
| Supabase gratis di-pause karena tidak aktif | Cron harian menulis ke database. Cek status di dashboard. |
| Cron Hobby meleset waktunya | Tidak masalah untuk data harian, karena cron idempoten |
| Dianggap memberi nasihat investasi | Disclaimer di semua halaman dan aturan larangan di prompt AI |
| Tabel `backtests` membengkak karena backtest anonim selalu disimpan | Ukuran `result` terbatas (periode maksimal 5 tahun, sekitar 1.250 titik kurva ekuitas). Pantau ukuran database di dashboard Supabase, dan tambahkan rate limit per IP kalau mulai disalahgunakan. |
