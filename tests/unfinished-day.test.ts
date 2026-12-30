import { describe, expect, it } from "vitest";
import type { Bar } from "@/lib/backtest/types";
import { withoutUnfinishedDay } from "@/lib/data/update-prices";

const at = (date: string, hhmm: string) => Date.parse(`${date}T${hhmm}:00+07:00`) / 1000;
const bar = (date: string): Bar => ({ date, open: 1, high: 1, low: 1, close: 1, volume: 1 });

describe("withoutUnfinishedDay", () => {
  const bars = [bar("2026-12-29"), bar("2026-12-30")];

  it("membuang candle hari ini selama jam bursa", () => {
    expect(withoutUnfinishedDay(bars, at("2026-12-30", "12:10")).map((b) => b.date)).toEqual(["2026-12-29"]);
  });

  it("menyimpan candle hari ini setelah bursa tutup", () => {
    expect(withoutUnfinishedDay(bars, at("2026-12-30", "17:05"))).toHaveLength(2);
  });
});
