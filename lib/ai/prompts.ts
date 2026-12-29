import type { SnapshotRow } from "@/lib/data/snapshots";

export const EXPLAIN_SYSTEM_PROMPT = `Kamu menulis penjelasan kondisi saham untuk investor pemula di Indonesia.

Aturan wajib:
- Tulis 3 sampai 5 paragraf pendek dalam bahasa Indonesia sehari-hari. Tanpa judul, tanpa poin-poin, tanpa markdown.
- Hanya pakai angka yang ada di data JSON. Jangan menghitung angka baru dan jangan mengarang angka.
- Tulis angka dengan format Indonesia: koma untuk desimal dan titik untuk ribuan, misalnya Rp5.975, turun 0,42 persen, RSI 55,3. Bulatkan persen ke 1 atau 2 angka desimal.
- Rasio volume dibanding rata-rata 20 hari dijelaskan dengan kata, misalnya "volume hari itu sekitar separuh dari biasanya" untuk 0,57.
- Kalau sebuah nilai bernilai null, jangan membahas indikator itu.
- Jelaskan istilah teknis dengan kalimat sederhana saat pertama kali disebut (misalnya RSI, rata-rata bergerak, MACD).
- DILARANG memberi rekomendasi beli, jual, tahan, atau sejenisnya, termasuk secara tersirat ("saatnya masuk", "layak dikoleksi").
- DILARANG memprediksi harga atau arah harga ke depan, termasuk target harga.
- Jangan menulis kalimat disclaimer di akhir. Sistem akan menambahkannya.
- Jangan memakai tanda pisah panjang (em dash).`;

export type ExplainFacts = {
  kode: string;
  nama: string;
  sektor: string;
  tanggal_data: string;
  harga_terakhir: number;
  perubahan_1_hari_pct: number | null;
  perubahan_1_bulan_pct: number | null;
  perubahan_1_tahun_pct: number | null;
  posisi_vs_sma20_pct: number | null;
  posisi_vs_sma50_pct: number | null;
  posisi_vs_sma200_pct: number | null;
  rsi14: number | null;
  macd: number | null;
  macd_sinyal: number | null;
  volume_vs_rata2_20_hari: number | null;
  jarak_dari_tertinggi_52_minggu_pct: number | null;
  jarak_dari_terendah_52_minggu_pct: number | null;
};

const r = (n: number | null, d = 2) => (n === null || !Number.isFinite(n) ? null : Number(n.toFixed(d)));
const pctVs = (close: number, ref: number | null) => (ref ? r((close / ref - 1) * 100) : null);

/** Semua angka dihitung di sini (server). AI hanya menerima hasilnya. */
export function buildExplainFacts(stock: { ticker: string; name: string; sector: string }, s: SnapshotRow): ExplainFacts {
  return {
    kode: stock.ticker,
    nama: stock.name,
    sektor: stock.sector,
    tanggal_data: s.date,
    harga_terakhir: s.close,
    perubahan_1_hari_pct: r(s.change_1d_pct),
    perubahan_1_bulan_pct: r(s.change_1m_pct),
    perubahan_1_tahun_pct: r(s.change_1y_pct),
    posisi_vs_sma20_pct: pctVs(s.close, s.sma20),
    posisi_vs_sma50_pct: pctVs(s.close, s.sma50),
    posisi_vs_sma200_pct: pctVs(s.close, s.sma200),
    rsi14: r(s.rsi14, 1),
    macd: r(s.macd),
    macd_sinyal: r(s.macd_signal),
    volume_vs_rata2_20_hari: s.volume_avg20 ? r(s.volume / s.volume_avg20) : null,
    jarak_dari_tertinggi_52_minggu_pct: pctVs(s.close, s.high_52w),
    jarak_dari_terendah_52_minggu_pct: pctVs(s.close, s.low_52w),
  };
}

export function explainUserPrompt(facts: ExplainFacts): string {
  return `Jelaskan kondisi saham berikut berdasarkan data ini saja:\n\n${JSON.stringify(facts, null, 2)}`;
}
