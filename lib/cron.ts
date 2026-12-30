import "server-only";
import { revalidateTag } from "next/cache";
import { apiError } from "@/lib/api";
import { checkAlerts } from "@/lib/alerts";
import { PRICES_TAG } from "@/lib/data/queries";
import { updateAllPrices } from "@/lib/data/update-prices";
import { createAdminClient } from "@/lib/supabase/admin";

/** Jumlah giliran. Harus sama dengan jumlah entri cron di vercel.json. */
export const SHARDS = 4;

export function cronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && request.headers.get("authorization") === `Bearer ${secret}`;
}

/** Perbarui harga untuk satu giliran (0 sampai SHARDS-1), atau semua saham kalau `shard` tidak diisi. */
export async function runDailyUpdate(shard?: number): Promise<Response> {
  if (shard !== undefined && (!Number.isInteger(shard) || shard < 0 || shard >= SHARDS)) {
    return apiError(400, "VALIDATION_ERROR", `Giliran harus 0 sampai ${SHARDS - 1}.`, { shard: "Nilai tidak valid" });
  }
  const tag = `[cron${shard ?? ""}]`;
  const report = await updateAllPrices(createAdminClient(), {
    shard,
    shards: shard === undefined ? undefined : SHARDS,
    concurrency: 8,
    log: (m) => console.log(`${tag} ${m}`),
  });
  revalidateTag(PRICES_TAG, { expire: 0 });

  // Notifikasi harga untuk saham di giliran ini. Kegagalan di sini tidak menggagalkan pembaruan harga.
  const alerts = await checkAlerts(
    createAdminClient(),
    report.updated.filter((u) => u.rows > 0).map((u) => u.ticker),
  ).catch((err) => {
    console.error(`${tag} cek notifikasi gagal`, err);
    return { triggered: 0, pushed: 0 };
  });

  if (report.failed.length) console.error(`${tag} gagal: ${report.failed.map((f) => f.ticker).join(", ")}`);
  return Response.json({
    shard: shard ?? "semua",
    updated: report.updated.filter((u) => u.rows > 0).length,
    noTrades: report.updated.filter((u) => u.rows === 0).map((u) => u.ticker),
    refetched: report.updated.filter((u) => u.refetched).map((u) => u.ticker),
    failed: report.failed,
    alerts,
  });
}
