import type { SupabaseClient } from "@supabase/supabase-js";
import { yahooSymbol } from "./yahoo";

/**
 * Data fundamental dari modul quoteSummary Yahoo Finance (tidak resmi).
 * Butuh cookie dan "crumb" dari Yahoo. Diperbarui seminggu sekali, karena laporan keuangan
 * hanya berubah tiap kuartal.
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export type FundamentalRow = {
  ticker: string;
  market_cap: number | null;
  pe: number | null;
  pbv: number | null;
  dividend_yield: number | null;
  roe: number | null;
  der: number | null;
  revenue: number | null;
  eps: number | null;
  net_income: { year: number; value: number }[];
};

type Raw = { raw?: number } | undefined;
type QuoteSummary = {
  quoteSummary?: {
    result?: {
      summaryDetail?: { trailingPE?: Raw; dividendYield?: Raw; marketCap?: Raw };
      defaultKeyStatistics?: { priceToBook?: Raw; trailingEps?: Raw };
      financialData?: { returnOnEquity?: Raw; debtToEquity?: Raw; totalRevenue?: Raw };
      incomeStatementHistory?: { incomeStatementHistory?: { endDate?: Raw; netIncome?: Raw }[] };
    }[];
    error?: { description?: string } | null;
  };
};

export type YahooSession = { cookie: string; crumb: string };

export async function yahooSession(): Promise<YahooSession> {
  const first = await fetch("https://fc.yahoo.com", { headers: { "User-Agent": UA }, redirect: "manual", cache: "no-store" });
  const cookie = first.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const crumb = await (
    await fetch("https://query2.finance.yahoo.com/v1/test/getcrumb", {
      headers: { "User-Agent": UA, Cookie: cookie },
      cache: "no-store",
    })
  ).text();
  if (!cookie || !crumb || crumb.length > 40) throw new Error("Yahoo: gagal mendapatkan sesi");
  return { cookie, crumb };
}

const num = (v: Raw, scale = 1) => (typeof v?.raw === "number" && Number.isFinite(v.raw) ? v.raw * scale : null);

export function parseQuoteSummary(ticker: string, json: QuoteSummary): FundamentalRow {
  const r = json.quoteSummary?.result?.[0];
  if (!r) throw new Error(json.quoteSummary?.error?.description ?? "Yahoo: data fundamental kosong");
  const sd = r.summaryDetail ?? {};
  const ks = r.defaultKeyStatistics ?? {};
  const fd = r.financialData ?? {};
  const history = r.incomeStatementHistory?.incomeStatementHistory ?? [];
  return {
    ticker,
    market_cap: num(sd.marketCap),
    pe: num(sd.trailingPE),
    pbv: num(ks.priceToBook),
    dividend_yield: num(sd.dividendYield, 100),
    roe: num(fd.returnOnEquity, 100),
    der: num(fd.debtToEquity),
    revenue: num(fd.totalRevenue),
    eps: num(ks.trailingEps),
    net_income: history
      .filter((h) => typeof h.endDate?.raw === "number" && typeof h.netIncome?.raw === "number")
      .map((h) => ({ year: new Date((h.endDate!.raw as number) * 1000).getUTCFullYear(), value: h.netIncome!.raw as number }))
      .sort((a, b) => a.year - b.year),
  };
}

export async function fetchFundamentals(ticker: string, session: YahooSession): Promise<FundamentalRow> {
  const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
    yahooSymbol(ticker),
  )}?modules=summaryDetail,defaultKeyStatistics,financialData,incomeStatementHistory&crumb=${encodeURIComponent(session.crumb)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Cookie: session.cookie },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  return parseQuoteSummary(ticker, (await res.json()) as QuoteSummary);
}

/** Perbarui fundamental untuk daftar saham. Kegagalan satu saham tidak menghentikan yang lain. */
export async function updateFundamentals(
  client: SupabaseClient,
  tickers: string[],
  opts: { concurrency?: number; log?: (m: string) => void } = {},
) {
  const session = await yahooSession();
  const failed: { ticker: string; reason: string }[] = [];
  let updated = 0;
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(opts.concurrency ?? 4, tickers.length) }, async () => {
      while (next < tickers.length) {
        const ticker = tickers[next++];
        try {
          const row = await fetchFundamentals(ticker, session);
          const { error } = await client
            .from("fundamentals")
            .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "ticker" });
          if (error) throw new Error(error.message);
          updated++;
        } catch (err) {
          const reason = err instanceof Error ? err.message : String(err);
          failed.push({ ticker, reason });
          opts.log?.(`${ticker}: GAGAL ${reason}`);
        }
      }
    }),
  );
  return { updated, failed };
}
