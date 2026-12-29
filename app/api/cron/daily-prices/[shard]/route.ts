import { apiError } from "@/lib/api";
import { cronAuthorized, runDailyUpdate } from "@/lib/cron";

export const maxDuration = 300;

/** Dipanggil Vercel Cron sekitar pukul 17.00 WIB, Senin–Jumat, satu panggilan per giliran (0 sampai 3). */
export async function GET(request: Request, { params }: RouteContext<"/api/cron/daily-prices/[shard]">) {
  if (!cronAuthorized(request)) return apiError(401, "UNAUTHORIZED", "Akses ditolak.");
  const raw = (await params).shard;
  return runDailyUpdate(/^\d+$/.test(raw) ? Number(raw) : Number.NaN);
}
