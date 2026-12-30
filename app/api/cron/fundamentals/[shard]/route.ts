import { revalidateTag } from "next/cache";
import { apiError } from "@/lib/api";
import { cronAuthorized, SHARDS } from "@/lib/cron";
import { updateFundamentals } from "@/lib/data/fundamentals";
import { FUNDAMENTALS_TAG } from "@/lib/data/queries-extra";
import { listStocks } from "@/lib/data/update-prices";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;

/** Dipanggil Vercel Cron setiap Sabtu, satu panggilan per giliran (0 sampai 3). */
export async function GET(request: Request, { params }: RouteContext<"/api/cron/fundamentals/[shard]">) {
  if (!cronAuthorized(request)) return apiError(401, "UNAUTHORIZED", "Akses ditolak.");
  const raw = (await params).shard;
  const shard = /^\d+$/.test(raw) ? Number(raw) : -1;
  if (shard < 0 || shard >= SHARDS) {
    return apiError(400, "VALIDATION_ERROR", `Giliran harus 0 sampai ${SHARDS - 1}.`, { shard: "Nilai tidak valid" });
  }
  const client = createAdminClient();
  const tickers = (await listStocks(client)).map((s) => s.ticker).filter((_, i) => i % SHARDS === shard);
  const result = await updateFundamentals(client, tickers, { concurrency: 6 });
  if (result.updated > 0) revalidateTag(FUNDAMENTALS_TAG, { expire: 0 });
  return Response.json({ shard, updated: result.updated, failed: result.failed.length });
}
