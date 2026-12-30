import { describe, expect, it } from "vitest";
import { isTriggered } from "@/lib/alert-rule";
import { parseRss } from "@/lib/data/news";
import { parseQuoteSummary } from "@/lib/data/fundamentals";
import { countActive, matches, type ScreenerRow } from "@/lib/screener";

const row = (over: Partial<ScreenerRow> = {}): ScreenerRow => ({
  ticker: "AAAA",
  name: "Contoh",
  sector: "Keuangan",
  isLq45: true,
  close: 1000,
  change1d: 1,
  change1m: 5,
  change1y: -10,
  rsi14: 45,
  value20: 5_000_000_000,
  vsSma50: 2,
  vsSma200: -3,
  fromHigh52: -15,
  pe: 10,
  pbv: 1.5,
  dividendYield: 4,
  roe: 12,
  profitable: true,
  ...over,
});

describe("screener", () => {
  it("lolos tanpa filter", () => expect(matches(row(), {})).toBe(true));

  it("menyaring rentang angka dan data kosong", () => {
    expect(matches(row(), { rsi14: { max: 30 } })).toBe(false);
    expect(matches(row({ rsi14: 25 }), { rsi14: { max: 30 } })).toBe(true);
    expect(matches(row({ rsi14: null }), { rsi14: { max: 30 } })).toBe(false);
  });

  it("menyaring posisi terhadap SMA", () => {
    expect(matches(row(), { sma50: "above" })).toBe(true);
    expect(matches(row(), { sma200: "above" })).toBe(false);
  });

  it("PER negatif tidak lolos syarat PER", () => {
    expect(matches(row({ pe: -5 }), { pe: { max: 15 } })).toBe(false);
  });

  it("menyaring jarak dari tertinggi 52 minggu", () => {
    expect(matches(row(), { maxFromHigh52: 10 })).toBe(false);
    expect(matches(row({ fromHigh52: -8 }), { maxFromHigh52: 10 })).toBe(true);
  });

  it("menghitung filter yang aktif", () => {
    expect(countActive({})).toBe(0);
    expect(countActive({ rsi14: {}, sma50: "any", lq45Only: false })).toBe(0);
    expect(countActive({ rsi14: { max: 30 }, lq45Only: true })).toBe(2);
  });
});

describe("notifikasi harga", () => {
  const bar = { ticker: "BBCA", date: "2026-12-31", high: 6100, low: 5900, close: 6000 };
  it("terpicu saat high menyentuh harga untuk arah naik", () => {
    expect(isTriggered({ direction: "above", price: 6100, created_at: "2026-12-30T10:00:00Z" }, bar)).toBe(true);
    expect(isTriggered({ direction: "above", price: 6125, created_at: "2026-12-30T10:00:00Z" }, bar)).toBe(false);
  });
  it("terpicu saat low menyentuh harga untuk arah turun", () => {
    expect(isTriggered({ direction: "below", price: 5900, created_at: "2026-12-30T10:00:00Z" }, bar)).toBe(true);
  });
  it("tidak memakai candle sebelum notifikasi dipasang", () => {
    expect(isTriggered({ direction: "above", price: 6000, created_at: "2027-01-02T10:00:00Z" }, bar)).toBe(false);
  });
});

describe("parser data luar", () => {
  it("membaca RSS Google News", () => {
    const xml = `<rss><channel><item><title>Saham BBCA Naik &amp; Asing Beli - Kontan</title><link>https://example.com/a</link><pubDate>Wed, 30 Dec 2026 03:00:00 GMT</pubDate><source url="https://kontan.co.id">Kontan</source></item></channel></rss>`;
    expect(parseRss(xml)).toEqual([
      { title: "Saham BBCA Naik & Asing Beli", source: "Kontan", url: "https://example.com/a", publishedAt: "2026-12-30T03:00:00.000Z" },
    ]);
  });

  it("membaca quoteSummary Yahoo dan mengubah rasio ke persen", () => {
    const f = parseQuoteSummary("BBCA", {
      quoteSummary: {
        result: [
          {
            summaryDetail: { trailingPE: { raw: 12.5 }, dividendYield: { raw: 0.0604 }, marketCap: { raw: 7e14 } },
            defaultKeyStatistics: { priceToBook: { raw: 2.6 }, trailingEps: { raw: 483 } },
            financialData: { returnOnEquity: { raw: 0.212 } },
            incomeStatementHistory: {
              incomeStatementHistory: [
                { endDate: { raw: 1767139200 }, netIncome: { raw: 5.7e13 } },
                { endDate: { raw: 1735603200 }, netIncome: { raw: 5.4e13 } },
              ],
            },
          },
        ],
      },
    });
    expect(f.dividend_yield).toBeCloseTo(6.04, 6);
    expect(f.roe).toBeCloseTo(21.2, 6);
    expect(f.net_income.map((n) => n.year)).toEqual([2024, 2025]);
  });
});
