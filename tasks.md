# Tasks: Kupas (12 jam)

Kerjakan berurutan. Satu task = satu langkah yang bisa dicek hasilnya. Referensi teknis ada di `design.md`, dan jadwal per jam ada di `design.md` bagian 16.

## Jam 0–1: Fondasi

- [x] 1. Setup proyek Next.js
  - Buat proyek Next.js (App Router, TypeScript, ESLint, Tailwind CSS), Zod, Vitest, Lightweight Charts, `@google/genai`, `@supabase/supabase-js`
  - Buat struktur folder sesuai `design.md` bagian 13
  - Buat `.env.example` sesuai `design.md` bagian 14, pastikan `.env*` (kecuali `.env.example`) masuk `.gitignore`
  - _Requirements: 10.4_

- [x] 2. Supabase dan skema database
  - Buat migrasi SQL di `supabase/migrations/` sesuai `design.md` bagian 6, termasuk RLS
  - Buat helper Supabase di `lib/supabase/` (`server.ts` dengan anon key, `admin.ts` dengan service role)
  - Buat `lib/data/prices.ts` dengan helper `getPrices` yang membaca per halaman (batas 1.000 baris)
  - _Requirements: 10.3_

- [x] 3. Deploy kerangka ke Vercel
  - Hubungkan repo GitHub ke Vercel, isi environment variables, pastikan halaman kosong bisa membaca tabel `stocks`
  - _Requirements: 1.2_

## Jam 1–3: Data dan indikator

- [x] 4. Modul indikator teknikal
  - SMA, EMA, RSI (Wilder), MACD, dan Bollinger Bands di `lib/indicators/` sesuai `design.md` bagian 8
  - Unit test untuk setiap indikator di `tests/indicators.test.ts`
  - _Requirements: 3.7, 11.1_

- [x] 5. Pengambil data Yahoo Finance
  - `lib/data/yahoo.ts`: ambil dan parsing data harian, ubah timestamp ke tanggal WIB, lewati baris yang mengandung `null`
  - _Requirements: 1.1_

- [x] 6. Snapshot
  - `lib/data/snapshots.ts` menghitung isi `stock_snapshots` (termasuk `sparkline`) sesuai definisi di `design.md` bagian 8
  - _Requirements: 2.1, 3.4_

- [x] 7. Seed LQ45 dan backfill
  - `data/lq45.json` (diisi manual dari pengumuman IDX terbaru, termasuk periode) dan `scripts/backfill.ts` dengan `range=10y`
  - Tandai ticker di file dengan `is_lq45 = true` dan ticker lama yang sudah tidak ada dengan `is_lq45 = false`
  - Perintah `npm run backfill`, lalu jalankan ke database
  - _Requirements: 1.1, 1.9_

- [x] 8. Endpoint cron harian
  - `lib/data/update-prices.ts` berisi logika inti, dipakai oleh `app/api/cron/daily-prices/route.ts` dan `scripts/update-prices.ts`
  - Validasi `CRON_SECRET`, `range=1mo`, upsert idempoten, maksimal 5 request paralel, lanjutkan walau ada ticker yang gagal, deteksi stock split, `revalidateTag("prices")`
  - `vercel.json` dengan jadwal cron
  - Tes manual di URL Vercel. Kalau Yahoo memblokir, siapkan cadangan sesuai `design.md` bagian 18.
  - _Requirements: 1.2–1.7, 1.9_

## Jam 3–5,5: Halaman saham

- [x] 9. Layout dasar
  - Navigasi, footer dengan disclaimer, helper format angka Indonesia di `lib/format.ts` beserta unit test
  - _Requirements: 7.1, 9.4_

- [x] 10. Halaman daftar saham `/saham`
  - Tabel saham `is_lq45 = true` dari `stock_snapshots` dengan grafik mini, pengurutan, pencarian, warna perubahan harga, tanggal data
  - `loading.tsx` dan `error.tsx`
  - _Requirements: 1.8, 2.1–2.5, 9.1–9.3_

- [x] 11. Halaman detail saham `/saham/[ticker]`
  - Grafik candlestick + volume dengan Lightweight Charts, pilihan rentang waktu, tombol indikator, statistik ringkas, atribusi TradingView, tanggal data, halaman 404, tombol "Backtest saham ini"
  - _Requirements: 1.8, 3.1–3.6, 9.1–9.3_

## Jam 5,5–8: Backtest

- [x] 12. Mesin backtest
  - `lib/backtest/` sesuai `design.md` bagian 9
  - Unit test: eksekusi di harga pembukaan t+1, sinyal hari terakhir diabaikan, pembelian per lot, biaya transaksi, penurunan terdalam, beli lalu simpan, win rate `null` tanpa transaksi
  - _Requirements: 5.2–5.7, 5.10, 11.2_

- [x] 13. Endpoint backtest
  - `POST /api/backtest` dengan validasi Zod sesuai tabel validasi di `design.md` bagian 9, error per kolom, ambil data dengan pemanasan 1 tahun, simpan ke `backtests`, kembalikan `{ id }`
  - _Requirements: 5.1, 5.4, 5.9, 6.1, 10.1, 10.2_

- [x] 14. Halaman `/backtest` dan `/backtest/[id]`
  - Form input dengan nilai default dan pesan error per kolom, arahkan ke `/backtest/[id]` setelah berhasil
  - Halaman hasil: kartu statistik, kurva ekuitas vs beli lalu simpan, tabel transaksi, tombol "Bagikan", metadata Open Graph, halaman 404
  - _Requirements: 5.1, 5.6–5.9, 6.1–6.4_

## Jam 8–10: AI

- [x] 15. Penjelasan saham oleh AI
  - `lib/ai/client.ts` (Gemini Flash-Lite), `lib/ai/prompts.ts` (aturan larangan), `lib/ai/cache.ts` (baca/tulis `ai_cache`)
  - `POST /api/ai/explain` dengan streaming, fakta dari `stock_snapshots`, cek cache, kalimat penutup ditambahkan server, simpan ke cache hanya kalau stream selesai
  - Panel "Jelaskan saham ini" di halaman detail: tampilkan cache dari server kalau ada, kalau tidak tampilkan tombol, dan tampilkan pesan ramah kalau AI gagal
  - _Requirements: 4.1–4.8, 7.2, 7.3_

## Jam 10–11: Halaman pendukung

- [x] 16. Landing page `/` dan halaman `/tentang`
  - _Requirements: 7.4, 8.1–8.3_

- [x] 17. Cek tampilan HP
  - Cek semua halaman di lebar 360 px, tampilan loading, dan error
  - _Requirements: 9.1–9.3_

## Jam 11–12: Rilis

- [x] 18. GitHub Actions
  - Workflow lint, typecheck, test
  - _Requirements: 11.3_

- [x] 19. README
  - _Requirements: 11.4_

- [x] 20. Cek production
  - Panggil cron production sekali, cek log di dashboard Vercel, buka link share dari HP
  - _Requirements: 1.2, 6.2_

## Lanjutan: fundamental, berita, akun, screener

- [x] 21. Migration akun dan fundamental
  - Tabel fundamentals, watchlists, holdings, price_alerts, push_subscriptions, RLS, batas baris per pengguna
  - _Requirements: 14.1, 16.4, 16.5, 17.5_

- [x] 22. Data fundamental
  - `lib/data/fundamentals.ts`, `npm run fundamentals`, cron mingguan 4 shard, panel di halaman detail
  - _Requirements: 14.1–14.4_

- [x] 23. Berita
  - `lib/data/news.ts`, panel "Kenapa harganya bergerak?" dengan pergerakan terbesar 20 hari
  - _Requirements: 15.1–15.4_

- [x] 24. Akun, watchlist, portofolio
  - Halaman `/masuk` dan `/akun`, tombol pantau di halaman detail, hapus akun
  - _Requirements: 16.1–16.6_

- [x] 25. Notifikasi harga dan Web Push
  - Pemeriksaan di cron harian, service worker, VAPID, manifest
  - _Requirements: 17.1–17.5_

- [x] 26. Screener
  - `lib/screener.ts` dengan unit test, halaman `/screener`
  - _Requirements: 18.1–18.4_

- [ ] 27. Cek notifikasi browser di perangkat asli
  - Aktifkan notifikasi di Chrome Android dan iPhone (setelah dipasang ke layar utama), pasang notifikasi yang pasti terpicu, tunggu cron sore
  - _Requirements: 17.4_
