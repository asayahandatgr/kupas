import { describe, expect, it } from "vitest";
import { parseLiveChart, parseSpark } from "@/lib/data/live-yahoo";
import { inTradingWindow, isLiveNewer, isMarketOpen, type LiveQuote } from "@/lib/live";

// Selasa 29 Desember 2026, dalam detik Unix. 09.00 WIB = 02.00 UTC.
const at = (hhmm: string, date = "2026-12-29") => Date.parse(`${date}T${hhmm}:00+07:00`) / 1000;

describe("jam bursa", () => {
  it("mengenali jam bursa WIB di hari kerja", () => {
    expect(inTradingWindow(at("08:50"))).toBe(false);
    expect(inTradingWindow(at("09:00"))).toBe(true);
    expect(inTradingWindow(at("12:30"))).toBe(true); // jeda siang tetap dianggap sesi berjalan
    expect(inTradingWindow(at("16:30"))).toBe(true);
    expect(inTradingWindow(at("16:31"))).toBe(false);
    expect(inTradingWindow(at("10:00", "2027-01-02"))).toBe(false); // Sabtu
  });

  it("hari libur: harga terakhir bukan dari hari ini berarti bursa tidak buka", () => {
    expect(isMarketOpen("2026-12-28", at("10:00"))).toBe(false);
    expect(isMarketOpen("2026-12-29", at("10:00"))).toBe(true);
  });
});

describe("parseLiveChart", () => {
  const json = {
    chart: {
      error: null,
      result: [
        {
          meta: {
            regularMarketPrice: 6050,
            regularMarketTime: at("10:40"),
            previousClose: 6000,
            regularMarketDayHigh: 6075,
            regularMarketDayLow: 5990,
            regularMarketVolume: 12_000_000,
          },
          timestamp: [at("09:00"), at("09:05")],
          indicators: { quote: [{ open: [null, 6010] }] },
        },
      ],
    },
  };

  it("mengambil harga, perubahan, dan candle hari ini", () => {
    const q = parseLiveChart(json, "BBCA", at("10:50"));
    expect(q.price).toBe(6050);
    expect(q.changePct).toBeCloseTo(0.8333, 3);
    expect(q.date).toBe("2026-12-29");
    expect(q.dayOpen).toBe(6010);
    expect(q.marketOpen).toBe(true);
  });

  it("menolak respons tanpa harga", () => {
    expect(() => parseLiveChart({ chart: { error: null, result: null } }, "BBCA", at("10:50"))).toThrow();
  });
});

describe("parseSpark", () => {
  it("mengambil titik terakhir yang tidak null per saham", () => {
    const quotes = parseSpark(
      {
        "TLKM.JK": {
          symbol: "TLKM.JK",
          timestamp: [at("09:00"), at("09:05"), at("09:10")],
          close: [2160, 2170, null],
          previousClose: 2140,
        },
      },
      at("09:30"),
    );
    expect(quotes).toHaveLength(1);
    expect(quotes[0].ticker).toBe("TLKM");
    expect(quotes[0].price).toBe(2170);
    expect(quotes[0].time).toBe(at("09:05"));
  });
});

describe("isLiveNewer", () => {
  const base: LiveQuote = {
    ticker: "BBCA",
    price: 1,
    prevClose: 1,
    changePct: 0,
    time: 0,
    date: "2026-12-29",
    dayOpen: 1,
    dayHigh: 1,
    dayLow: 1,
    volume: 1,
    marketOpen: false,
  };

  it("memakai harga sementara saat bursa buka", () => {
    expect(isLiveNewer({ ...base, marketOpen: true }, "2026-12-28")).toBe(true);
  });

  it("memakai harga akhir sesi sebelum data penutupan resmi masuk", () => {
    expect(isLiveNewer(base, "2026-12-28")).toBe(true);
  });

  it("memakai harga penutupan kalau datanya sudah sama baru", () => {
    expect(isLiveNewer(base, "2026-12-29")).toBe(false);
    expect(isLiveNewer(null, "2026-12-29")).toBe(false);
  });
});
