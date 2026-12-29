import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { apiError } from "@/lib/api";
import { PRICES_TAG } from "@/lib/data/queries";
import { updateAllPrices } from "@/lib/data/update-prices";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;

/**
 * Dipanggil Vercel Cron pukul 10.00 UTC (17.00 WIB), Senin–Jumat.
 * `?revalidateOnly=1` hanya menyegarkan cache, dipakai script cadangan update-prices.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return apiError(401, "UNAUTHORIZED", "Akses ditolak.");
  }

  if (request.nextUrl.searchParams.get("revalidateOnly") === "1") {
    revalidateTag(PRICES_TAG, { expire: 0 });
    return Response.json({ revalidated: true });
  }

  const report = await updateAllPrices(createAdminClient(), { log: (m) => console.log(`[cron] ${m}`) });
  revalidateTag(PRICES_TAG, { expire: 0 });

  if (report.failed.length) console.error(`[cron] gagal: ${report.failed.map((f) => f.ticker).join(", ")}`);
  return Response.json({
    updated: report.updated.map((u) => u.ticker),
    refetched: report.updated.filter((u) => u.refetched).map((u) => u.ticker),
    failed: report.failed,
  });
}
