# Requirements: Kupas

## Pendahuluan

Kupas adalah website analisis saham LQ45 untuk investor ritel pemula. Kupas menampilkan grafik dengan indikator teknikal, menjelaskan kondisi saham dengan AI dalam bahasa sehari-hari, menguji strategi dengan data historis (backtest), menyaring saham (screener), dan mencatat portofolio pribadi.

Kupas adalah alat analisis dan edukasi. Kupas tidak memberi rekomendasi beli, jual, atau tahan.

Detail teknis (skema database, rumus, arsitektur) ada di `design.md`.

## Glosarium

- **LQ45:** 45 saham paling likuid di Bursa Efek Indonesia, diperbarui IDX tiap 6 bulan.
- **IHSG:** Indeks Harga Saham Gabungan, ticker Yahoo `^JKSE`.
- **Lot:** satuan pembelian saham di Indonesia, 1 lot = 100 lembar.
- **Backtest:** simulasi strategi trading memakai data harga masa lalu.
- **Screener:** fitur menyaring saham berdasarkan kriteria.
- **Snapshot:** ringkasan indikator terbaru per saham.

---

## Requirement 1: Data harga dan pembaruan otomatis

**User story:** Sebagai pengguna, saya ingin data harga selalu terbaru tanpa harus menunggu, supaya analisis saya memakai data yang benar.

### Kriteria penerimaan
1. Sistem HARUS menyimpan data harian (open, high, low, close, volume) untuk semua saham LQ45 dan IHSG minimal 5 tahun ke belakang.
2. Setiap hari bursa (Senin–Jumat) sekitar pukul 17.00 WIB, sistem HARUS mengambil data harga terbaru secara otomatis.
3. KETIKA proses pembaruan dijalankan lebih dari sekali untuk tanggal yang sama, MAKA sistem HARUS menghasilkan data yang sama tanpa duplikasi.
4. KETIKA pengambilan data satu saham gagal, MAKA sistem HARUS tetap memproses saham lainnya dan mencatat saham yang gagal.
5. KETIKA harga penutupan dari sumber data berbeda lebih dari 1% dengan data tersimpan untuk tanggal yang sama, MAKA sistem HARUS mengambil ulang seluruh data 5 tahun saham tersebut (penanganan stock split).
6. Endpoint pembaruan HARUS menolak request tanpa `CRON_SECRET` yang valid.
7. Halaman website HARUS membaca data dari database sendiri, tidak langsung dari Yahoo Finance.
8. Setiap halaman yang menampilkan harga HARUS menampilkan tanggal data terakhir.
9. KETIKA saham keluar dari LQ45, MAKA sistem HARUS tetap memperbarui datanya dan mempertahankannya di watchlist, portofolio, dan halaman detail saham, tetapi tidak menampilkannya di daftar saham (`/saham`) dan screener.

## Requirement 2: Daftar saham

**User story:** Sebagai pengguna, saya ingin melihat semua saham LQ45 dalam satu tabel, supaya saya bisa cepat melihat kondisinya.

### Kriteria penerimaan
1. Halaman `/saham` HARUS menampilkan tabel berisi kode saham, nama, sektor, harga terakhir, perubahan 1 hari (%), grafik mini 1 bulan, dan RSI(14).
2. Pengguna HARUS bisa mengurutkan tabel berdasarkan setiap kolom angka.
3. Pengguna HARUS bisa mencari saham berdasarkan kode atau nama.
4. Perubahan harga positif HARUS ditampilkan hijau, dan negatif merah.
5. KETIKA pengguna mengklik baris saham, MAKA sistem HARUS membuka halaman detail saham tersebut.

## Requirement 3: Detail saham dan grafik

**User story:** Sebagai pengguna, saya ingin melihat grafik harga lengkap dengan indikator, supaya saya bisa menganalisis pergerakan saham.

### Kriteria penerimaan
1. Halaman `/saham/[ticker]` HARUS menampilkan grafik candlestick dengan volume.
2. Pengguna HARUS bisa memilih rentang waktu: 1 bulan, 3 bulan, 6 bulan, 1 tahun, dan 5 tahun.
3. Pengguna HARUS bisa menyalakan dan mematikan indikator: SMA 20, SMA 50, SMA 200, Bollinger Bands, RSI(14), dan MACD(12, 26, 9).
4. Halaman HARUS menampilkan statistik ringkas: harga terakhir, perubahan 1 hari/1 bulan/1 tahun, harga tertinggi dan terendah 52 minggu, dan volume rata-rata 20 hari.
5. Grafik HARUS mencantumkan atribusi TradingView.
6. KETIKA kode saham tidak ditemukan, MAKA sistem HARUS menampilkan halaman 404 dengan tautan kembali ke daftar saham.
7. Perhitungan indikator HARUS mengikuti rumus di `design.md` bagian 8.

## Requirement 4: Penjelasan grafik oleh AI

**User story:** Sebagai investor pemula, saya ingin penjelasan kondisi saham dalam bahasa sehari-hari, supaya saya paham tanpa harus menguasai istilah teknis.

### Kriteria penerimaan
1. Halaman detail saham HARUS punya panel "Jelaskan saham ini" yang menampilkan penjelasan AI dalam 3–5 paragraf pendek berbahasa Indonesia.
2. Penjelasan HARUS tampil bertahap (streaming).
3. Sistem HARUS menghitung semua angka di server, lalu AI hanya menjelaskan angka yang diberikan.
4. Penjelasan HARUS di-cache per saham per tanggal data.
5. KETIKA penjelasan sudah ada di cache, MAKA sistem HARUS menampilkannya ke semua pengunjung, termasuk yang belum login, tanpa memanggil AI dan tanpa mengurangi kuota AI pengguna.
6. KETIKA penjelasan belum ada di cache dan pengunjung belum login, MAKA sistem HARUS meminta pengunjung login untuk membuat penjelasan baru.

## Requirement 5: Screener manual

**User story:** Sebagai pengguna, saya ingin menyaring saham dengan kriteria tertentu, supaya saya menemukan saham yang sesuai kondisi yang saya cari.

### Kriteria penerimaan
1. Halaman `/screener` HARUS menyediakan filter sektor dan kondisi untuk: RSI(14), perubahan 1 hari/1 bulan/1 tahun, posisi harga terhadap SMA 50 dan SMA 200 (%), volume dibanding rata-rata 20 hari, dan jarak dari harga tertinggi 52 minggu (%).
2. Setiap kondisi HARUS memakai operator `<`, `<=`, `>`, atau `>=` dengan nilai angka.
3. Hasil HARUS tampil dalam tabel yang bisa diurutkan, dengan tautan ke halaman detail saham.
4. KETIKA tidak ada saham yang memenuhi kriteria, MAKA sistem HARUS menampilkan pesan yang jelas.

## Requirement 6: Screener dengan kalimat biasa

**User story:** Sebagai pengguna, saya ingin mengetik kriteria dengan kalimat biasa, supaya saya tidak perlu mengatur filter satu per satu.

### Kriteria penerimaan
1. Pengguna yang sudah login HARUS bisa mengetik kriteria, misalnya "saham bank yang RSI-nya di bawah 30".
2. AI HARUS mengubah kalimat menjadi filter JSON sesuai skema di `design.md` bagian 10.2.
3. Sistem HARUS memvalidasi filter JSON sebelum menjalankannya, termasuk field pengurutan dan batas jumlah hasil. AI tidak boleh menulis query database.
4. Sistem HARUS menampilkan filter hasil terjemahan AI di form filter manual, supaya pengguna bisa mengecek dan mengeditnya.
5. KETIKA validasi gagal atau AI tidak memahami kalimat, MAKA sistem HARUS menampilkan pesan dan menyarankan filter manual.
6. Proyek HARUS punya set evaluasi minimal 30 kalimat beserta filter yang benar, dan script yang menghitung persentase akurasinya.

## Requirement 7: Backtest strategi

**User story:** Sebagai pengguna, saya ingin menguji strategi trading dengan data masa lalu, supaya saya tahu apakah strategi itu pernah berhasil.

### Kriteria penerimaan
1. Halaman `/backtest` HARUS memungkinkan pengguna memilih saham, strategi, parameter strategi, periode (maksimal 5 tahun), modal awal, dan biaya transaksi.
2. Sistem HARUS mendukung strategi:
   - **MA Cross:** beli saat MA cepat memotong ke atas MA lambat, jual saat memotong ke bawah. Parameter MA berupa bilangan bulat 5–200, dan MA cepat harus lebih kecil dari MA lambat.
   - **RSI:** beli saat RSI di bawah batas beli, jual saat RSI di atas batas jual. Periode RSI berupa bilangan bulat 2–50. Batas beli dan batas jual dalam rentang 1–99, dan batas beli harus lebih kecil dari batas jual.
3. Sinyal HARUS dihitung dari harga penutupan hari ke-t, dan transaksi dieksekusi pada harga pembukaan hari ke-t+1.
4. Pembelian HARUS dalam satuan lot (100 lembar). Sisa uang yang tidak cukup untuk 1 lot tetap menjadi kas.
5. Nilai default: modal Rp10.000.000, biaya beli 0,15%, biaya jual 0,25%, MA Cross 20/50, RSI periode 14 dengan batas beli 30 dan batas jual 70, dan periode 3 tahun terakhir. Modal HARUS dalam rentang Rp1.000.000–Rp10.000.000.000, dan setiap biaya transaksi dalam rentang 0–1%. Batas lengkap ada di `design.md` bagian 9.
6. Hasil HARUS menampilkan: nilai akhir, total return (%), CAGR (%), penurunan terdalam (%), jumlah transaksi, persentase transaksi untung, dan return strategi beli lalu simpan sebagai pembanding.
7. Hasil HARUS menampilkan grafik kurva ekuitas strategi dibanding beli lalu simpan, dan tabel semua transaksi.
8. KETIKA input tidak valid, MAKA sistem HARUS menampilkan pesan kesalahan di kolom yang bermasalah.

## Requirement 8: Share hasil backtest

**User story:** Sebagai pengguna, saya ingin membagikan hasil backtest, supaya teman saya bisa melihatnya.

### Kriteria penerimaan
1. Setiap hasil backtest HARUS punya tombol "Bagikan" yang menyalin link `/backtest/[id]`.
2. Halaman `/backtest/[id]` HARUS bisa dibuka tanpa login dan menampilkan hasil lengkap.
3. Halaman share HARUS punya judul dan deskripsi untuk pratinjau link di media sosial (Open Graph).
4. Hasil backtest dari pengunjung tanpa login HARUS tetap disimpan, supaya tetap bisa dibagikan.

## Requirement 9: Penjelasan hasil backtest oleh AI

**User story:** Sebagai pengguna, saya ingin penjelasan hasil backtest, supaya saya paham arti angka-angkanya.

### Kriteria penerimaan
1. Halaman hasil backtest HARUS punya tombol "Jelaskan hasil ini" untuk pengguna yang sudah login.
2. AI HARUS menjelaskan hasil berdasarkan ringkasan angka, termasuk perbandingan dengan beli lalu simpan.
3. Penjelasan HARUS tampil bertahap (streaming).

## Requirement 10: Akun dan login

**User story:** Sebagai pengguna, saya ingin punya akun, supaya watchlist dan portofolio saya tersimpan.

### Kriteria penerimaan
1. Pengguna HARUS bisa login dengan email (magic link) atau akun Google.
2. Halaman daftar saham, detail saham, screener manual, backtest, dan halaman share HARUS bisa dibuka tanpa login.
3. Fitur AI yang memanggil AI baru, watchlist, dan portofolio HARUS meminta login.
4. Pengguna HARUS bisa logout dari menu navigasi.

## Requirement 11: Watchlist

**User story:** Sebagai pengguna, saya ingin menyimpan saham yang saya pantau, supaya saya bisa cepat melihatnya lagi.

### Kriteria penerimaan
1. Halaman detail saham HARUS punya tombol tambah atau hapus dari watchlist.
2. Halaman `/watchlist` HARUS menampilkan saham di watchlist dengan kolom yang sama seperti tabel daftar saham.
3. Pengguna HARUS hanya bisa melihat dan mengubah watchlist miliknya sendiri.

## Requirement 12: Portofolio

**User story:** Sebagai pengguna, saya ingin mencatat saham yang saya punya, supaya saya tahu kinerja portofolio saya.

### Kriteria penerimaan
1. Pengguna HARUS bisa menambah, mengubah, dan menghapus kepemilikan saham berisi kode saham, jumlah lot, dan harga rata-rata.
2. Halaman `/portofolio` HARUS menampilkan per saham: jumlah lot, harga rata-rata, harga terakhir, nilai pasar, dan untung/rugi belum terealisasi (Rp dan %).
3. Halaman HARUS menampilkan total nilai portofolio, total untung/rugi, dan grafik donut alokasi per sektor.
4. Halaman HARUS menampilkan perbandingan return 1 tahun setiap saham yang dimiliki dengan return 1 tahun IHSG.
5. Pengguna HARUS hanya bisa melihat dan mengubah portofolio miliknya sendiri.
6. KETIKA pengguna menambah saham yang sudah ada di portofolionya, MAKA sistem HARUS menolaknya dan menampilkan pesan agar pengguna mengubah data yang sudah ada.

## Requirement 13: Disclaimer dan batasan AI

**User story:** Sebagai pemilik website, saya ingin website tidak dianggap memberi nasihat investasi, supaya tidak menyesatkan pengguna dan tidak melanggar aturan.

### Kriteria penerimaan
1. Footer semua halaman HARUS menampilkan: "Kupas adalah alat analisis dan edukasi, bukan rekomendasi investasi."
2. Semua prompt AI HARUS melarang rekomendasi beli, jual, atau tahan, dan melarang prediksi harga.
3. Setiap jawaban AI berbentuk teks (penjelasan grafik dan penjelasan backtest) HARUS diakhiri: "Ini penjelasan edukatif, bukan rekomendasi investasi." Screener kalimat biasa dikecualikan karena outputnya berupa filter JSON.
4. Halaman `/tentang` HARUS menjelaskan sumber data, metodologi indikator dan backtest, periode LQ45 yang dipakai, dan disclaimer lengkap.

## Requirement 14: Pembatasan pemakaian AI

**User story:** Sebagai pemilik website, saya ingin pemakaian AI dibatasi, supaya kuota gratis tidak cepat habis.

### Kriteria penerimaan
1. Setiap pengguna HARUS dibatasi maksimal 30 panggilan AI per hari. Hari dihitung dalam zona WIB, dan batas di-reset pukul 00.00 WIB.
2. KETIKA batas tercapai, MAKA sistem HARUS menampilkan pesan bahwa batas harian sudah habis dan bisa dipakai lagi mulai pukul 00.00 WIB.
3. KETIKA layanan AI gagal atau kuota habis, MAKA sistem HARUS menampilkan pesan yang ramah tanpa merusak halaman.
4. API key AI HARUS hanya dipakai di server.
5. Hitungan pemakaian AI HARUS hanya bisa diubah oleh server. Pengguna hanya boleh membaca hitungan miliknya sendiri.

## Requirement 15: Landing page

**User story:** Sebagai pengunjung baru, saya ingin langsung paham apa itu Kupas, supaya saya tertarik mencobanya.

### Kriteria penerimaan
1. Halaman `/` HARUS menjelaskan masalah dan solusi dalam satu kalimat utama.
2. Halaman HARUS menampilkan cuplikan fitur utama: grafik, penjelasan AI, backtest, dan screener.
3. Halaman HARUS punya tombol menuju daftar saham dan menuju backtest.

## Requirement 16: Tampilan dan pengalaman pengguna

### Kriteria penerimaan
1. Semua halaman HARUS nyaman dipakai di layar HP (lebar 360 px) dan laptop.
2. Setiap halaman yang memuat data HARUS menampilkan tampilan loading.
3. Setiap halaman HARUS menampilkan pesan error yang jelas kalau data gagal dimuat.
4. Format angka HARUS mengikuti format Indonesia: `Rp5.975`, `12,5%`.
5. Website HARUS mendukung mode terang dan gelap.

## Requirement 17: Keamanan

### Kriteria penerimaan
1. Semua input API HARUS divalidasi dengan Zod.
2. Semua error API HARUS memakai format `{ "error": { "code": "...", "message": "..." } }`.
3. Tabel data pengguna HARUS dilindungi Row Level Security sesuai `design.md` bagian 6.
4. Service role key Supabase, API key AI, dan `CRON_SECRET` HARUS hanya ada di server dan tidak boleh di-commit ke repository.

## Requirement 18: Kualitas kode

### Kriteria penerimaan
1. Semua fungsi indikator HARUS punya unit test yang membandingkan hasil dengan nilai acuan.
2. Mesin backtest HARUS punya unit test untuk: eksekusi di harga pembukaan hari berikutnya, pembelian per lot, biaya transaksi, dan perhitungan penurunan terdalam.
3. Validasi filter screener HARUS punya unit test.
4. GitHub Actions HARUS menjalankan lint, typecheck, dan test di setiap push dan pull request.
5. README HARUS berisi: masalah, demo, fitur, diagram arsitektur, keputusan teknis, hasil evaluasi AI, cara menjalankan, dan disclaimer.
