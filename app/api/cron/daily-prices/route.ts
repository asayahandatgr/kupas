import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { apiError } from "@/lib/api";
import { cronAuthorized, runDailyUpdate } from "@/lib/cron";
import { PRICES_TAG } from "@/lib/data/queries";

export const maxDuration = 300;

/**
 * Memperbarui semua saham sekaligus. Dipakai untuk pemanggilan manual di lokal.
 * Di Vercel, cron memanggil /api/cron/daily-prices/0 sampai /3 supaya tiap panggilan di bawah 300 detik.
 * `?revalidateOnly=1` hanya menyegarkan cache, dipakai script cadangan update-prices.
 */
export async function GET(request: NextRequest) {
  if (!cronAuthorized(request)) return apiError(401, "UNAUTHORIZED", "Akses ditolak.");
  if (request.nextUrl.searchParams.get("revalidateOnly") === "1") {
    revalidateTag(PRICES_TAG, { expire: 0 });
    return Response.json({ revalidated: true });
  }
  return runDailyUpdate();
}
