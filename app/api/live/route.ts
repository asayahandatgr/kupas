import type { NextRequest } from "next/server";
import { apiError } from "@/lib/api";
import { getLiveChunk } from "@/lib/data/live-cache";
import { getStockList } from "@/lib/data/queries";

const MAX_TICKERS = 300;
const CHUNK = 15;

/**
 * Harga sementara untuk saham yang sedang tampil di tabel /saham (`?tickers=BBCA,TLKM`).
 * Semua saham dibagi ke kelompok tetap berisi 15 kode, dan tiap kelompok disimpan 60 detik,
 * sehingga pengunjung yang melihat halaman yang sama memakai hasil yang sama.
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("tickers") ?? "";
  const requested = [...new Set(raw.toUpperCase().split(",").map((t) => t.trim()).filter(Boolean))];
  if (requested.length === 0 || requested.length > MAX_TICKERS || requested.some((t) => !/^[A-Z]{4}$/.test(t))) {
    return apiError(400, "VALIDATION_ERROR", `Kirim 1 sampai ${MAX_TICKERS} kode saham 4 huruf.`, {
      tickers: "Format: BBCA,TLKM",
    });
  }

  try {
    const { stocks } = await getStockList();
    const all = stocks.filter((s) => s.snapshot).map((s) => s.ticker);
    const index = new Map(all.map((t, i) => [t, i]));
    const chunkIds = new Set(requested.flatMap((t) => (index.has(t) ? [Math.floor(index.get(t)! / CHUNK)] : [])));
    const chunks = await Promise.all(
      [...chunkIds].map((id) => getLiveChunk(all.slice(id * CHUNK, id * CHUNK + CHUNK)).catch(() => [])),
    );
    const wanted = new Set(requested);
    const quotes = chunks.flat().filter((q) => wanted.has(q.ticker));
    if (quotes.length === 0 && chunkIds.size > 0) throw new Error("Tidak ada harga terkini");
    return Response.json(
      { quotes, fetchedAt: Math.floor(Date.now() / 1000) },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30" } },
    );
  } catch (err) {
    console.error("[live] gagal", err);
    return apiError(503, "DATA_UNAVAILABLE", "Harga terkini sedang tidak tersedia. Menampilkan harga penutupan.");
  }
}
