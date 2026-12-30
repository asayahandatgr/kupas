# Requirements: Kupas

## Pendahuluan

Kupas adalah website analisis saham Bursa Efek Indonesia (BEI) untuk investor ritel pemula. Kupas menampilkan grafik dengan indikator teknikal, menjelaskan kondisi saham dengan AI dalam bahasa sehari-hari, dan menguji strategi dengan data historis (backtest) yang hasilnya bisa dibagikan.

Kupas adalah alat analisis dan edukasi. Kupas tidak memberi rekomendasi beli, jual, atau tahan.

Versi ini dikerjakan dalam 12 jam. Fitur yang ditunda (login, watchlist, portofolio, screener, penjelasan backtest oleh AI) tercatat di `design.md` bagian 2. Rencana lama 6 hari disimpan di `arsip/rencana-6-hari/`.

Detail teknis (skema database, rumus, arsitektur) ada di `design.md`.

## Glosarium

- **LQ45:** 45 saham paling likuid di Bursa Efek Indonesia, diperbarui IDX tiap 6 bulan.
- **Lot:** satuan pembelian saham di Indonesia, 1 lot = 100 lembar.
- **Backtest:** simulasi strategi trading memakai data harga masa lalu.
- **Snapshot:** ringkasan indikator terbaru per saham.
- **Tanggal data:** tanggal harga penutupan terakhir yang tersimpan di database.

---

## Requirement 1: Data harga dan pembaruan otomatis

**User story:** Sebagai pengguna, saya ingin data harga selalu terbaru tanpa harus menunggu, supaya analisis saya memakai data yang benar.

### Kriteria penerimaan
1. Sistem HARUS menyimpan data harian (open, high, low, close, volume) untuk semua saham yang tercatat di BEI dan tersedia di sumber data: 10 tahun untuk saham LQ45 dan 5 tahun untuk saham lain, atau sejak saham itu tercatat kalau lebih pendek.
2. Setiap hari bursa (Senin–Jumat) sekitar pukul 17.00 WIB, sistem HARUS mengambil data harga terbaru secara otomatis.
3. KETIKA proses pembaruan dijalankan lebih dari sekali untuk tanggal yang sama, MAKA sistem HARUS menghasilkan data yang sama tanpa duplikasi.
4. KETIKA pengambilan data satu saham gagal, MAKA sistem HARUS tetap memproses saham lainnya dan mencatat saham yang gagal.
5. KETIKA harga penutupan dari sumber data berbeda lebih dari 1% dengan data tersimpan untuk tanggal yang sama, MAKA sistem HARUS mengambil ulang seluruh data 10 tahun saham tersebut (penanganan stock split).
6. Endpoint pembaruan HARUS menolak request tanpa `CRON_SECRET` yang valid.
7. Halaman website HARUS membaca data harian dari database sendiri, tidak langsung dari Yahoo Finance. Pengecualiannya hanya harga sementara selama jam bursa (Requirement 12), yang diambil server dari Yahoo dan disimpan sementara 60 detik.
8. Setiap halaman yang menampilkan harga HARUS menampilkan tanggal data.
9. KETIKA saham tidak lagi tercatat di BEI, MAKA sistem HARUS berhenti memperbaruinya dan tidak menampilkannya di daftar saham, tetapi tetap mempertahankan halaman detailnya dan link backtest yang memakainya. Label LQ45 mengikuti daftar LQ45 periode berjalan.
10. KETIKA sumber data tidak punya harga untuk sebuah saham, MAKA saham itu TIDAK BOLEH tampil di daftar, dan halaman daftar HARUS menyebut berapa saham yang tidak ditampilkan.
11. Halaman detail HARUS memberi peringatan untuk saham dengan rata-rata nilai transaksi 20 hari di bawah Rp1 miliar, saham di Papan Pemantauan Khusus, dan saham yang tidak punya data baru lebih dari 5 hari.

## Requirement 2: Daftar saham

**User story:** Sebagai pengguna, saya ingin melihat semua saham BEI dalam satu tabel, supaya saya bisa cepat melihat kondisinya.

### Kriteria penerimaan
1. Halaman `/saham` HARUS menampilkan tabel berisi kode saham, nama, label LQ45, sektor, harga terakhir, perubahan 1 hari (%), grafik mini 1 bulan, rata-rata nilai transaksi 20 hari, dan RSI(14). Urutan awal dari nilai transaksi terbesar.
2. Pengguna HARUS bisa mengurutkan tabel berdasarkan setiap kolom angka.
3. Pengguna HARUS bisa mencari saham berdasarkan kode atau nama, menyaring berdasarkan sektor, dan menampilkan LQ45 saja.
4. Perubahan harga positif HARUS ditampilkan hijau, dan negatif merah.
5. KETIKA pengguna mengklik baris saham, MAKA sistem HARUS membuka halaman detail saham tersebut.
6. Tabel HARUS menampilkan 50 baris dulu, dengan tombol untuk menampilkan 50 baris berikutnya.

## Requirement 3: Detail saham dan grafik

**User story:** Sebagai pengguna, saya ingin melihat grafik harga lengkap dengan indikator, supaya saya bisa menganalisis pergerakan saham.

### Kriteria penerimaan
1. Halaman `/saham/[ticker]` HARUS menampilkan grafik candlestick dengan volume.
2. Pengguna HARUS bisa memilih rentang waktu: 1 bulan, 3 bulan, 6 bulan, 1 tahun, dan 5 tahun.
3. Pengguna HARUS bisa menyalakan dan mematikan indikator: SMA 20, SMA 50, SMA 200, Bollinger Bands, RSI(14), dan MACD(12, 26, 9).
4. Halaman HARUS menampilkan statistik ringkas: harga terakhir, perubahan 1 hari/1 bulan/1 tahun, harga tertinggi dan terendah 52 minggu, dan volume rata-rata 20 hari.
5. Grafik HARUS mencantumkan atribusi TradingView.
6. KETIKA kode saham tidak ditemukan, MAKA sistem HARUS menampilkan halaman 404 dengan tautan kembali ke daftar saham.
7. Perhitungan indikator dan statistik HARUS mengikuti definisi di `design.md` bagian 8.

## Requirement 4: Penjelasan saham oleh AI

**User story:** Sebagai investor pemula, saya ingin penjelasan kondisi saham dalam bahasa sehari-hari, supaya saya paham tanpa harus menguasai istilah teknis.

### Kriteria penerimaan
1. Halaman detail saham HARUS punya panel "Jelaskan saham ini" yang menampilkan penjelasan AI dalam 3–5 paragraf pendek berbahasa Indonesia.
2. Penjelasan baru HARUS tampil bertahap (streaming).
3. Sistem HARUS menghitung semua angka di server, lalu AI hanya menjelaskan angka yang diberikan.
4. Penjelasan HARUS di-cache per saham per tanggal data.
5. KETIKA penjelasan sudah ada di cache, MAKA sistem HARUS langsung menampilkannya tanpa memanggil AI.
6. KETIKA penjelasan belum ada di cache, MAKA pengunjung HARUS bisa membuatnya dengan menekan tombol, tanpa login. Hasilnya disimpan ke cache, sehingga AI dipanggil paling banyak sekali per saham per tanggal data.
7. KETIKA layanan AI gagal atau kuota habis, MAKA sistem HARUS menampilkan pesan yang ramah tanpa merusak halaman, dan tidak menyimpan jawaban yang tidak lengkap ke cache.
8. API key AI HARUS hanya dipakai di server.
9. Sistem HARUS membatasi jumlah penjelasan baru untuk seluruh website per hari (zona WIB, default 400, bisa diatur lewat `AI_DAILY_LIMIT`). KETIKA batas tercapai, MAKA sistem HARUS menampilkan pesan bahwa kuota hari ini habis, sementara penjelasan yang sudah ada di cache tetap bisa dibaca.

## Requirement 5: Backtest strategi

**User story:** Sebagai pengguna, saya ingin menguji strategi trading dengan data masa lalu, supaya saya tahu apakah strategi itu pernah berhasil.

### Kriteria penerimaan
1. Halaman `/backtest` HARUS memungkinkan pengguna memilih saham, strategi, parameter strategi, periode (maksimal 5 tahun), modal awal, dan biaya transaksi.
2. Sistem HARUS mendukung strategi:
   - **MA Cross:** beli saat MA cepat memotong ke atas MA lambat, jual saat memotong ke bawah. Parameter MA berupa bilangan bulat 5–200, dan MA cepat harus lebih kecil dari MA lambat.
   - **RSI:** beli saat RSI di bawah batas beli, jual saat RSI di atas batas jual. Periode RSI berupa bilangan bulat 2–50. Batas beli dan batas jual dalam rentang 1–99, dan batas beli harus lebih kecil dari batas jual.
3. Sinyal HARUS dihitung dari harga penutupan hari ke-t, dan transaksi dieksekusi pada harga pembukaan hari ke-t+1.
4. Indikator HARUS dihitung dengan data sebelum tanggal mulai (pemanasan), supaya strategi bisa memberi sinyal sejak hari pertama periode.
5. Pembelian HARUS dalam satuan lot (100 lembar). Sisa uang yang tidak cukup untuk 1 lot tetap menjadi kas.
6. Nilai default: modal Rp10.000.000, biaya beli 0,15%, biaya jual 0,25%, MA Cross 20/50, RSI periode 14 dengan batas beli 30 dan batas jual 70, dan periode 3 tahun terakhir. Modal HARUS dalam rentang Rp1.000.000–Rp10.000.000.000, dan setiap biaya transaksi dalam rentang 0–1%.
7. Hasil HARUS menampilkan: nilai akhir, total return (%), CAGR (%), penurunan terdalam (%), jumlah transaksi, persentase transaksi untung, dan return strategi beli lalu simpan sebagai pembanding.
8. Hasil HARUS menampilkan grafik kurva ekuitas strategi dibanding beli lalu simpan, dan tabel semua transaksi.
9. KETIKA input tidak valid, MAKA sistem HARUS menampilkan pesan kesalahan di kolom yang bermasalah.
10. Aturan simulasi yang lebih rinci HARUS mengikuti `design.md` bagian 9.

## Requirement 6: Share hasil backtest

**User story:** Sebagai pengguna, saya ingin membagikan hasil backtest, supaya teman saya bisa melihatnya.

### Kriteria penerimaan
1. Setiap hasil backtest HARUS disimpan dan punya tombol "Bagikan" yang menyalin link `/backtest/[id]`.
2. Halaman `/backtest/[id]` HARUS bisa dibuka siapa saja dan menampilkan hasil lengkap.
3. Halaman share HARUS punya judul dan deskripsi untuk pratinjau link di media sosial (Open Graph).
4. KETIKA ID backtest tidak ditemukan, MAKA sistem HARUS menampilkan halaman 404 dengan tautan ke `/backtest`.

## Requirement 7: Disclaimer dan batasan AI

**User story:** Sebagai pemilik website, saya ingin website tidak dianggap memberi nasihat investasi, supaya tidak menyesatkan pengguna dan tidak melanggar aturan.

### Kriteria penerimaan
1. Footer semua halaman HARUS menampilkan: "Kupas adalah alat analisis dan edukasi, bukan rekomendasi investasi."
2. Prompt AI HARUS melarang rekomendasi beli, jual, atau tahan, dan melarang prediksi harga.
3. Setiap penjelasan AI HARUS diakhiri: "Ini penjelasan edukatif, bukan rekomendasi investasi." Kalimat ini ditambahkan oleh server, bukan diserahkan ke AI.
4. Halaman `/tentang` HARUS menjelaskan sumber data, sumber dan tanggal daftar saham, periode LQ45 yang dipakai, metodologi indikator dan backtest, dan disclaimer lengkap.

## Requirement 8: Landing page

**User story:** Sebagai pengunjung baru, saya ingin langsung paham apa itu Kupas, supaya saya tertarik mencobanya.

### Kriteria penerimaan
1. Halaman `/` HARUS menjelaskan masalah dan solusi dalam satu kalimat utama.
2. Halaman HARUS menampilkan cuplikan tiga fitur: grafik, penjelasan AI, dan backtest.
3. Halaman HARUS punya tombol menuju daftar saham dan menuju backtest.

## Requirement 9: Tampilan dan pengalaman pengguna

### Kriteria penerimaan
1. Semua halaman HARUS nyaman dipakai di layar HP (lebar 360 px) dan laptop.
2. Setiap halaman yang memuat data HARUS menampilkan tampilan loading.
3. Setiap halaman HARUS menampilkan pesan error yang jelas kalau data gagal dimuat.
4. Format angka HARUS mengikuti format Indonesia: `Rp5.975`, `12,5%`.

## Requirement 10: Keamanan

### Kriteria penerimaan
1. Semua input API HARUS divalidasi dengan Zod.
2. Semua error API HARUS memakai format `{ "error": { "code": "...", "message": "..." } }`.
3. Semua tabel HARUS dilindungi Row Level Security sesuai `design.md` bagian 6.
4. Service role key Supabase, API key AI, dan `CRON_SECRET` HARUS hanya ada di server dan tidak boleh di-commit ke repository.

## Requirement 11: Kualitas kode

### Kriteria penerimaan
1. Semua fungsi indikator HARUS punya unit test yang membandingkan hasil dengan nilai acuan.
2. Mesin backtest HARUS punya unit test untuk: eksekusi di harga pembukaan hari berikutnya, pembelian per lot, biaya transaksi, dan perhitungan penurunan terdalam.
3. GitHub Actions HARUS menjalankan lint, typecheck, dan test di setiap push dan pull request.
4. README HARUS berisi: masalah, demo, fitur, diagram arsitektur, keputusan teknis, cara menjalankan, dan disclaimer.

## Requirement 12: Harga sementara selama jam bursa

**User story:** Sebagai pengguna, saya ingin melihat harga bergerak selama jam bursa tanpa harus menunggu sore, supaya saya tahu kondisi saham hari ini.

### Kriteria penerimaan
1. Selama jam bursa (Senin–Jumat, sekitar 09.00–16.15 WIB), halaman `/saham` dan `/saham/[ticker]` HARUS memperbarui harga dan perubahan 1 hari secara otomatis setiap 60 detik, tanpa memuat ulang halaman.
2. Grafik di halaman detail HARUS menampilkan candle hari ini dari harga sementara.
3. Setiap harga sementara HARUS diberi label jam datanya dan keterangan "tertunda sekitar 10 menit". Harga penutupan terakhir tetap ditampilkan sebagai pembanding di halaman detail.
4. Indikator, statistik, penjelasan AI, dan backtest HARUS tetap memakai harga penutupan dari database.
5. Server HARUS menyimpan harga sementara paling lama 60 detik, sehingga Yahoo dipanggil paling banyak sekali per menit per permintaan yang sama.
6. Browser HARUS berhenti meminta harga sementara di luar jam bursa dan saat tab tidak terlihat.
7. KETIKA harga sementara gagal diambil, MAKA halaman HARUS tetap menampilkan harga penutupan tanpa rusak.
8. Di hari libur bursa, harga terakhir yang bukan dari hari ini TIDAK BOLEH ditandai sebagai harga sementara.
9. Cron dan backfill yang dijalankan saat bursa masih buka TIDAK BOLEH menyimpan candle hari ini, karena harganya belum final.

## Requirement 13: Peta level harga dan kalkulator rencana

**User story:** Sebagai pengguna, saya ingin tahu level harga penting dan menghitung risiko rencana saya, supaya saya bisa menyusun rencana sendiri sebelum membeli.

Kupas tidak memberi rekomendasi area beli atau jual. Menurut POJK No. 6 Tahun 2026, rekomendasi produk pasar modal tertentu butuh izin penasihat investasi, dan disclaimer tidak mengubah sifat rekomendasi.

### Kriteria penerimaan
1. Halaman detail saham HARUS menampilkan peta level harga: tertinggi dan terendah 52 minggu, SMA 20/50/200, pita Bollinger, dan sampai 3 zona titik balik di atas dan 3 di bawah harga penutupan dari data 1 tahun terakhir.
2. Setiap level HARUS punya penjelasan cara pelaku pasar biasa membacanya dan jaraknya dari harga penutupan. Label level TIDAK BOLEH memakai kata "beli", "jual", "entry", atau "target".
3. Grafik HARUS punya tombol "Level harga" untuk menampilkan zona titik balik sebagai garis.
4. Kalkulator HARUS menerima harga beli, batas rugi, target, modal, dan rugi maksimal dari modal yang diisi pengguna, lalu menghitung jumlah lot, rugi kalau batas rugi tersentuh, untung kalau target tercapai (termasuk biaya), dan rasio untung dibanding rugi.
5. Kalkulator HARUS menampilkan seberapa sering, dalam 1 tahun terakhir, harga saham itu sempat turun sedalam batas rugi atau naik setinggi target dalam 20 hari bursa setelah sebuah hari, dengan keterangan bahwa itu statistik masa lalu.
6. Kalkulator HARUS memberi tahu kalau harga yang diisi bukan kelipatan fraksi harga BEI.
7. Bagian ini HARUS diawali disclaimer bahwa isinya analisis data masa lalu, bukan ajakan atau rekomendasi untuk membeli atau menjual.

## Requirement 14: Data fundamental

**User story:** Sebagai pengguna, saya ingin melihat laba, PER, PBV, dan dividen sebuah saham, supaya saya tidak hanya membaca grafik.

### Kriteria penerimaan
1. Halaman detail saham HARUS menampilkan PER, PBV, dividend yield, ROE, rasio utang terhadap ekuitas, pendapatan, kapitalisasi pasar, dan laba bersih per tahun dari data yang tersedia.
2. Setiap angka HARUS punya penjelasan singkat dalam bahasa sehari-hari, dan bagian ini HARUS menampilkan sumber serta tanggal pembaruan data.
3. Data fundamental HARUS diperbarui otomatis setiap minggu. Kegagalan satu saham TIDAK BOLEH menghentikan pembaruan saham lain.
4. KETIKA data fundamental sebuah saham tidak tersedia, MAKA halaman HARUS tetap tampil dengan keterangan bahwa datanya belum ada.

## Requirement 15: Berita di sekitar pergerakan harga

**User story:** Sebagai pengguna, saya ingin melihat berita tentang sebuah saham, terutama di hari harganya bergerak besar, supaya saya punya petunjuk kenapa harga bergerak.

### Kriteria penerimaan
1. Halaman detail saham HARUS menampilkan berita terbaru berisi judul, nama media, tanggal terbit, dan link ke artikel asli. Isi artikel TIDAK BOLEH disalin.
2. KETIKA dalam 20 hari bursa terakhir ada pergerakan harian 4% atau lebih, MAKA halaman HARUS menampilkan pergerakan terbesar dan berita di sekitar tanggal itu.
3. Halaman HARUS menyebutkan bahwa berita yang tampil belum tentu penyebab pergerakan harga.
4. KETIKA sumber berita gagal, MAKA bagian lain halaman HARUS tetap tampil.

## Requirement 16: Akun, watchlist, dan portofolio

**User story:** Sebagai pengguna, saya ingin menyimpan saham yang saya pantau dan posisi yang saya punya, supaya saya tidak perlu mencatatnya di tempat lain.

### Kriteria penerimaan
1. Pengguna HARUS bisa membuat akun dan masuk dengan email dan kata sandi minimal 8 karakter.
2. Pengguna yang masuk HARUS bisa menambah saham ke watchlist dari halaman detail saham, dan menghapusnya dari halaman detail maupun halaman Akun.
3. Pengguna HARUS bisa mencatat posisi portofolio (kode saham, jumlah lot, harga rata-rata), mengubah, dan menghapusnya. Halaman Akun HARUS menghitung nilai pasar dan untung atau rugi dari harga penutupan terakhir.
4. Data watchlist, portofolio, dan notifikasi HARUS hanya bisa dibaca dan diubah pemiliknya (RLS).
5. Jumlah baris per pengguna HARUS dibatasi: 200 watchlist, 200 portofolio, 100 notifikasi harga, 10 langganan push.
6. Pengguna HARUS bisa menghapus akun beserta semua datanya.

## Requirement 17: Notifikasi harga

**User story:** Sebagai pengguna, saya ingin diberi tahu kalau harga sebuah saham menyentuh angka tertentu, supaya saya tidak perlu mengecek setiap hari.

### Kriteria penerimaan
1. Pengguna yang masuk HARUS bisa memasang notifikasi "naik ke atau di atas" dan "turun ke atau di bawah" sebuah harga.
2. Notifikasi HARUS diperiksa setiap hari bursa setelah harga penutupan tersimpan, dan terpicu kalau harga tertinggi (untuk naik) atau terendah (untuk turun) hari itu menyentuh harga yang dipasang. Hanya candle sejak hari notifikasi dipasang yang dihitung.
3. Notifikasi yang terpicu HARUS tercatat dengan tanggal dan harganya, dan tampil di halaman Akun.
4. Pengguna HARUS bisa mengaktifkan notifikasi browser (Web Push). Langganan push yang sudah tidak berlaku HARUS dihapus otomatis.
5. Pengguna TIDAK BOLEH bisa menandai notifikasinya sendiri sebagai terpicu.

## Requirement 18: Screener

**User story:** Sebagai pengguna, saya ingin menyaring saham dengan kriteria angka, supaya saya bisa menemukan saham yang sesuai dengan cara saya menganalisis.

### Kriteria penerimaan
1. Halaman `/screener` HARUS bisa menyaring semua saham dengan sektor, LQ45, nilai transaksi rata-rata, harga, perubahan 1 hari, 1 bulan, 1 tahun, RSI 14, posisi terhadap SMA 50 dan 200, jarak dari tertinggi 52 minggu, PER, PBV, dividend yield, ROE, dan laba positif.
2. Hasil HARUS diperbarui tanpa memuat ulang halaman, bisa diurutkan, dan menampilkan jumlah saham yang lolos.
3. Saham yang datanya kosong TIDAK BOLEH lolos syarat angka.
4. Contoh kriteria HARUS diberi label bahan belajar, bukan saran saham.

## Di luar cakupan: rekomendasi beli, jual, atau area entry

Kupas tidak memberi rekomendasi beli, jual, atau area entry untuk saham tertentu. POJK No. 6 Tahun 2026 mewajibkan izin penasihat investasi untuk rekomendasi seperti itu, dan disclaimer tidak mengubah sifatnya sebagai rekomendasi. Penggantinya adalah peta level harga dan kalkulator rencana (Requirement 13), tempat angka rencana diisi pengguna sendiri.
