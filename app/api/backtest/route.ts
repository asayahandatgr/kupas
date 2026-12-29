import { apiError, readJson } from "@/lib/api";
import { lotsAffordable, runBacktest, SHARES_PER_LOT } from "@/lib/backtest/engine";
import { addDays, backtestRequestSchema, fieldErrors, WARMUP_DAYS } from "@/lib/backtest/schema";
import { getPrices } from "@/lib/data/prices";
import { formatDate, formatRupiah } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const parsed = backtestRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Periksa kembali isian yang ditandai.", fieldErrors(parsed.error));
  }
  const input = parsed.data;
  const client = createAdminClient();

  const { data: stock, error: stockError } = await client
    .from("stocks")
    .select("ticker")
    .eq("ticker", input.ticker)
    .maybeSingle();
  if (stockError) return apiError(500, "INTERNAL_ERROR", "Data saham gagal dibaca. Coba lagi sebentar lagi.");
  if (!stock) {
    return apiError(400, "VALIDATION_ERROR", "Saham tidak ditemukan.", { ticker: "Saham tidak ada di daftar Kupas" });
  }

  let bars;
  try {
    bars = await getPrices(client, input.ticker, { from: addDays(input.startDate, -WARMUP_DAYS), to: input.endDate });
  } catch {
    return apiError(500, "INTERNAL_ERROR", "Data harga gagal dibaca. Coba lagi sebentar lagi.");
  }

  const { data: firstRow } = await client
    .from("daily_prices")
    .select("date")
    .eq("ticker", input.ticker)
    .order("date", { ascending: true })
    .limit(1)
    .maybeSingle();
  const { data: lastRow } = await client
    .from("daily_prices")
    .select("date")
    .eq("ticker", input.ticker)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!firstRow || !lastRow) {
    return apiError(422, "DATA_UNAVAILABLE", `Belum ada data harga untuk ${input.ticker}.`);
  }

  const fields: Record<string, string> = {};
  const minStart = addDays(firstRow.date as string, WARMUP_DAYS);
  if (input.startDate < minStart) {
    fields.startDate = `Data ${input.ticker} dimulai ${formatDate(firstRow.date as string)}. Butuh 1 tahun data pemanasan, jadi tanggal mulai paling cepat ${formatDate(minStart)}.`;
  }
  if (input.endDate > (lastRow.date as string)) {
    fields.endDate = `Data terakhir ${formatDate(lastRow.date as string)}. Pilih tanggal selesai sampai tanggal itu.`;
  }

  const startIndex = bars.findIndex((b) => b.date >= input.startDate);
  if (!fields.startDate && !fields.endDate && (startIndex < 0 || startIndex >= bars.length - 1)) {
    fields.endDate = "Periode terlalu pendek. Butuh minimal 2 hari bursa.";
  }

  if (!fields.startDate && startIndex >= 0) {
    const firstOpen = bars[startIndex].open;
    if (lotsAffordable(input.capital, firstOpen, input.buyFeePct) < 1) {
      const need = firstOpen * SHARES_PER_LOT * (1 + input.buyFeePct / 100);
      fields.capital = `Modal belum cukup untuk 1 lot ${input.ticker} di awal periode (${formatRupiah(Math.ceil(need))}).`;
    }
  }

  if (Object.keys(fields).length) {
    return apiError(400, "VALIDATION_ERROR", "Periksa kembali isian yang ditandai.", fields);
  }

  const result = runBacktest({
    bars,
    startIndex,
    strategy: input.strategy,
    capital: input.capital,
    buyFeePct: input.buyFeePct,
    sellFeePct: input.sellFeePct,
  });

  const { data: saved, error: saveError } = await client
    .from("backtests")
    .insert({
      ticker: input.ticker,
      strategy: input.strategy,
      params: { capital: input.capital, buyFeePct: input.buyFeePct, sellFeePct: input.sellFeePct },
      start_date: bars[startIndex].date,
      end_date: bars[bars.length - 1].date,
      result,
    })
    .select("id")
    .single();
  if (saveError || !saved) {
    return apiError(500, "INTERNAL_ERROR", "Hasil backtest gagal disimpan. Coba lagi.");
  }

  return Response.json({ id: saved.id }, { status: 201 });
}
