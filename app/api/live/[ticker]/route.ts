import { apiError } from "@/lib/api";
import { getLiveQuote } from "@/lib/data/live-cache";
import { getStock } from "@/lib/data/queries";

/** Harga sementara satu saham untuk halaman detail. Tertunda sekitar 10 menit. */
export async function GET(_request: Request, { params }: RouteContext<"/api/live/[ticker]">) {
  const ticker = (await params).ticker.toUpperCase();
  if (!/^[A-Z]{4}$/.test(ticker)) {
    return apiError(400, "VALIDATION_ERROR", "Kode saham tidak valid.", { ticker: "Kode saham terdiri dari 4 huruf" });
  }
  if (!(await getStock(ticker))) return apiError(404, "NOT_FOUND", `Saham ${ticker} tidak ditemukan.`);

  try {
    const quote = await getLiveQuote(ticker);
    return Response.json(
      { quotes: [quote], fetchedAt: Math.floor(Date.now() / 1000) },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30" } },
    );
  } catch (err) {
    console.error(`[live] ${ticker} gagal`, err);
    return apiError(503, "DATA_UNAVAILABLE", "Harga terkini sedang tidak tersedia. Menampilkan harga penutupan.");
  }
}
