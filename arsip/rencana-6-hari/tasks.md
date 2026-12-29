# Tasks: Kupas

Kerjakan berurutan. Satu task = satu langkah yang bisa dicek hasilnya. Referensi teknis ada di `design.md`.

## Hari 1: Fondasi dan data

- [ ] 1. Setup proyek Next.js
  - Buat proyek Next.js (App Router, TypeScript, ESLint, Tailwind CSS), pasang shadcn/ui, Zod, Vitest
  - Buat struktur folder sesuai `design.md` bagian 13
  - Buat `.env.example` sesuai `design.md` bagian 14, pastikan `.env*` (kecuali `.env.example`) masuk `.gitignore`
  - _Requirements: 17.4_

- [ ] 2. Setup Supabase dan skema database
  - Buat migrasi SQL di `supabase/migrations/` sesuai `design.md` bagian 6, termasuk semua kebijakan Row Level Security
  - Buat helper Supabase di `lib/supabase/` (server, client, admin dengan service role)
  - _Requirements: 17.3_

- [ ] 3. Pengambil data Yahoo Finance
  - Buat `lib/data/yahoo.ts` untuk mengambil dan mem-parsing data harian sesuai `design.md` bagian 5
  - Tangani nilai `null` di data Yahoo (lewati baris yang tidak lengkap)
  - _Requirements: 1.1_

- [ ] 4. Seed LQ45 dan script backfill
  - Buat `data/lq45.json` (diisi manual dari pengumuman IDX terbaru) dan `scripts/backfill.ts` sesuai `design.md` bagian 7
  - Tandai ticker yang ada di file dengan `is_lq45 = true` dan ticker lama yang sudah tidak ada dengan `is_lq45 = false`
  - Tambahkan perintah `npm run backfill`
  - _Requirements: 1.1, 1.9_

- [ ] 5. Perhitungan snapshot
  - Buat `lib/data/snapshots.ts` yang menghitung isi `stock_snapshots` dari `daily_prices`
  - _Requirements: 1.1, 2.1, 5.1_
  - Catatan: memakai modul indikator dari task 7. Kalau task 7 belum ada, kerjakan task 7 dulu.

- [ ] 6. Endpoint cron harian
  - Buat `app/api/cron/daily-prices/route.ts` dan `vercel.json` sesuai `design.md` bagian 7
  - Validasi `CRON_SECRET`, upsert idempoten untuk semua ticker di tabel `stocks`, maksimal 5 request paralel, lanjutkan walau ada ticker yang gagal, deteksi stock split
  - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 1.9_

## Hari 2: Indikator dan halaman saham

- [ ] 7. Modul indikator teknikal
  - Buat SMA, EMA, RSI (Wilder), MACD, dan Bollinger Bands di `lib/indicators/` sesuai `design.md` bagian 8
  - Unit test untuk setiap indikator di `tests/indicators.test.ts`
  - _Requirements: 3.7, 18.1_

- [ ] 8. Layout dasar
  - Navigasi, footer dengan disclaimer, mode terang/gelap, helper format angka Indonesia
  - _Requirements: 13.1, 16.4, 16.5_

- [ ] 9. Halaman daftar saham `/saham`
  - Tabel saham LQ45 saat ini (`is_lq45 = true`) dengan grafik mini, pengurutan, pencarian, warna perubahan harga, tanggal data
  - Tampilan loading dan error
  - _Requirements: 1.8, 1.9, 2.1–2.5, 16.1–16.3_

- [ ] 10. Halaman detail saham `/saham/[ticker]`
  - Endpoint `GET /api/stocks/[ticker]/prices`
  - Grafik candlestick + volume dengan Lightweight Charts, pilihan rentang waktu, tombol indikator, statistik ringkas, atribusi TradingView, halaman 404
  - _Requirements: 3.1–3.6, 1.8_

## Hari 3: Backtest

- [ ] 11. Mesin backtest
  - Buat `lib/backtest/` sesuai `design.md` bagian 9
  - Unit test: eksekusi di harga pembukaan t+1, pembelian per lot, biaya transaksi, penurunan terdalam, pembanding beli lalu simpan
  - _Requirements: 7.2–7.6, 18.2_

- [ ] 12. Endpoint backtest
  - `POST /api/backtest` dengan validasi Zod sesuai tabel validasi di `design.md` bagian 9, pesan error per kolom
  - Selalu simpan hasil ke tabel `backtests` lewat server, dengan `user_id = null` untuk pengunjung tanpa login
  - _Requirements: 7.1, 7.2, 7.5, 7.8, 8.4, 17.1, 17.2_

- [ ] 13. Halaman backtest `/backtest`
  - Form input, kartu statistik, grafik kurva ekuitas vs beli lalu simpan, tabel transaksi, pesan error per kolom
  - _Requirements: 7.1, 7.6–7.8_

- [ ] 14. Halaman share `/backtest/[id]`
  - Bisa dibuka tanpa login, tombol "Bagikan", metadata Open Graph
  - _Requirements: 8.1–8.4_

## Hari 4: AI dan screener

- [ ] 15. Fondasi AI
  - `lib/ai/client.ts` (Gemini), `lib/ai/prompts.ts` (aturan larangan dan kalimat penutup untuk jawaban teks), `lib/ai/rate-limit.ts` (30 per hari zona WIB, increment atomik lewat service role, cache tidak dihitung), helper cache `ai_cache`
  - _Requirements: 13.2, 13.3, 14.1–14.5_

- [ ] 16. Penjelasan grafik AI
  - `POST /api/ai/explain` dengan streaming, fakta dihitung di server, cache per saham per tanggal, cek cache sebelum memanggil AI
  - Halaman detail saham membaca `ai_cache` di server, sehingga pengunjung tanpa login bisa melihat penjelasan yang sudah ada
  - Panel "Jelaskan saham ini" di halaman detail saham, dengan ajakan login kalau cache belum ada
  - _Requirements: 4.1–4.6_

- [ ] 17. Screener manual
  - `lib/screener/schema.ts` (Zod, `sortBy` dan `field` berupa enum, `limit` 1–45) dan `lib/screener/query.ts` (hanya saham `is_lq45 = true`), `POST /api/screener`, halaman `/screener`
  - Unit test validasi filter
  - _Requirements: 1.9, 5.1–5.4, 6.3, 18.3_

- [ ] 18. Screener kalimat biasa
  - `POST /api/ai/screener` dengan output terstruktur, validasi Zod, isi otomatis ke form filter manual
  - _Requirements: 6.1–6.5_

- [ ] 19. Evaluasi screener
  - `evals/screener.json` (minimal 30 kasus) dan `scripts/eval-screener.ts`, perintah `npm run eval`
  - _Requirements: 6.6_

- [ ] 20. Penjelasan backtest AI
  - `POST /api/ai/explain-backtest` dengan streaming, tombol "Jelaskan hasil ini"
  - _Requirements: 9.1–9.3_

## Hari 5: Akun, watchlist, portofolio

- [ ] 21. Login
  - Supabase Auth (magic link email dan Google), halaman `/login`, logout, proteksi fitur yang butuh login
  - _Requirements: 10.1–10.4_

- [ ] 22. Watchlist
  - Server Actions tambah/hapus, tombol di halaman detail saham, halaman `/watchlist`
  - _Requirements: 11.1–11.3_

- [ ] 23. Portofolio
  - Server Actions tambah/ubah/hapus (tolak tambah kalau saham sudah ada), halaman `/portofolio` dengan tabel, total, donut sektor, perbandingan dengan IHSG
  - _Requirements: 12.1–12.6_

- [ ] 24. Halaman `/tentang`
  - Sumber data, metodologi, periode LQ45, disclaimer lengkap
  - _Requirements: 13.4_

## Hari 6: Rapikan dan rilis

- [ ] 25. Landing page `/`
  - _Requirements: 15.1–15.3_

- [ ] 26. Cek tampilan HP dan konsistensi UI
  - Cek semua halaman di lebar 360 px, loading, error, mode gelap
  - _Requirements: 16.1–16.5_

- [ ] 27. GitHub Actions
  - Workflow lint, typecheck, test
  - _Requirements: 18.4_

- [ ] 28. Deploy ke Vercel
  - Set environment variables, jalankan backfill ke database production, cek cron di dashboard Vercel
  - _Requirements: 1.2_

- [ ] 29. README
  - _Requirements: 18.5_
