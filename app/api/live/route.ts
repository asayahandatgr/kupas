import { connection } from "next/server";
import { apiError } from "@/lib/api";
import { getLiveQuotes } from "@/lib/data/live-cache";
import { getLq45List } from "@/lib/data/queries";

/** Harga sementara semua saham LQ45, untuk tabel /saham. Tertunda sekitar 10 menit. */
export async function GET() {
  await connection();
  try {
    const { stocks } = await getLq45List();
    const quotes = await getLiveQuotes(stocks.map((s) => s.ticker));
    return Response.json(
      { quotes, fetchedAt: Math.floor(Date.now() / 1000) },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30" } },
    );
  } catch (err) {
    console.error("[live] gagal", err);
    return apiError(503, "DATA_UNAVAILABLE", "Harga terkini sedang tidak tersedia. Menampilkan harga penutupan.");
  }
}
