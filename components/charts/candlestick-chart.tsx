"use client";

import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from "lightweight-charts";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuote } from "@/components/live/live-quote-context";
import type { Bar } from "@/lib/backtest/types";
import { addDays } from "@/lib/backtest/schema";
import { bollinger, macd, rsi, sma, type Series } from "@/lib/indicators";
import { formatNumber } from "@/lib/format";
import { isLiveNewer } from "@/lib/live";
import type { PriceLevel } from "@/lib/levels";

type LiveBar = { time: Time; open: number; high: number; low: number; close: number; volume: number };

function applyLiveBar(
  s: { candles: ISeriesApi<"Candlestick">; volume: ISeriesApi<"Histogram"> },
  bar: LiveBar,
) {
  s.candles.update({ time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close });
  s.volume.update({
    time: bar.time,
    value: bar.volume,
    color: bar.close >= bar.open ? "rgba(23,102,63,0.28)" : "rgba(180,35,24,0.28)",
  });
}

const RANGES = [
  { key: "1m", label: "1 bln", days: 31 },
  { key: "3m", label: "3 bln", days: 92 },
  { key: "6m", label: "6 bln", days: 183 },
  { key: "1y", label: "1 thn", days: 366 },
  { key: "5y", label: "5 thn", days: 5 * 366 },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

type IndicatorKey = "sma20" | "sma50" | "sma200" | "bb" | "rsi" | "macd" | "levels";
const INDICATORS: { key: IndicatorKey; label: string; hint: string; sample: string }[] = [
  { key: "sma20", label: "SMA 20", hint: "rata-rata 20 hari", sample: "solid" },
  { key: "sma50", label: "SMA 50", hint: "rata-rata 50 hari", sample: "dashed" },
  { key: "sma200", label: "SMA 200", hint: "rata-rata 200 hari", sample: "dotted" },
  { key: "bb", label: "Bollinger", hint: "pita volatilitas 20 hari", sample: "band" },
  { key: "rsi", label: "RSI 14", hint: "panel bawah, 0 sampai 100", sample: "panel" },
  { key: "macd", label: "MACD", hint: "12, 26, 9 di panel bawah", sample: "panel" },
  { key: "levels", label: "Level harga", hint: "area harga pernah memantul atau tertahan", sample: "levels" },
];

const C = {
  ink: "#1d1b16",
  inkSoft: "#5b564b",
  rule: "#ddd6c6",
  surface: "#fffdf8",
  up: "#17663f",
  down: "#b42318",
  band: "#8a7d5c",
};

type Props = { bars: Bar[]; ticker: string; levels?: PriceLevel[] };

const NO_LEVELS: PriceLevel[] = [];

export function CandlestickChart({ bars, ticker, levels = NO_LEVELS }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState<RangeKey>("1y");
  const [active, setActive] = useState<Set<IndicatorKey>>(() => new Set(["sma20", "sma50"]));

  // Candle hari ini dari harga sementara (tertunda sekitar 10 menit), kalau bursa sedang buka.
  const { quote } = useLiveQuote();
  const lastDate = bars.length ? bars[bars.length - 1].date : null;
  const liveBar = useMemo<LiveBar | null>(() => {
    if (!isLiveNewer(quote, lastDate) || quote.dayOpen === null) return null;
    return {
      time: quote.date as Time,
      open: quote.dayOpen,
      high: Math.max(quote.dayHigh ?? quote.price, quote.price),
      low: Math.min(quote.dayLow ?? quote.price, quote.price),
      close: quote.price,
      volume: quote.volume ?? 0,
    };
  }, [quote, lastDate]);
  const liveBarRef = useRef<LiveBar | null>(null);
  const seriesRef = useRef<{ candles: ISeriesApi<"Candlestick">; volume: ISeriesApi<"Histogram"> } | null>(null);

  useEffect(() => {
    liveBarRef.current = liveBar;
    const s = seriesRef.current;
    if (s && liveBar) applyLiveBar(s, liveBar);
  }, [liveBar]);

  const computed = useMemo(() => {
    const closes = bars.map((b) => b.close);
    return {
      sma20: sma(closes, 20),
      sma50: sma(closes, 50),
      sma200: sma(closes, 200),
      bb: bollinger(closes, 20, 2),
      rsi: rsi(closes, 14),
      macd: macd(closes, 12, 26, 9),
    };
  }, [bars]);

  const subPanes = (active.has("rsi") ? 1 : 0) + (active.has("macd") ? 1 : 0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || bars.length === 0) return;

    const chart: IChartApi = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: C.surface },
        textColor: C.inkSoft,
        fontFamily: getComputedStyle(document.body).fontFamily,
        fontSize: 12,
        attributionLogo: true, // atribusi TradingView wajib tampil
        panes: { separatorColor: C.rule, separatorHoverColor: C.rule },
      },
      grid: { vertLines: { color: "#efeadf" }, horzLines: { color: "#efeadf" } },
      rightPriceScale: { borderColor: C.rule },
      timeScale: { borderColor: C.rule, rightOffset: 2 },
      crosshair: { vertLine: { color: C.inkSoft }, horzLine: { color: C.inkSoft } },
      localization: { locale: "id-ID", priceFormatter: (p: number) => formatNumber(p, 0) },
      handleScroll: { vertTouchDrag: false },
    });

    const toLine = (series: Series) =>
      series.flatMap((v, i) => (v === null ? [] : [{ time: bars[i].date as Time, value: v }]));

    const candles = chart.addSeries(CandlestickSeries, {
      upColor: C.up,
      downColor: C.down,
      borderUpColor: C.up,
      borderDownColor: C.down,
      wickUpColor: C.up,
      wickDownColor: C.down,
      priceLineColor: C.ink,
    });
    candles.setData(bars.map((b) => ({ time: b.date as Time, open: b.open, high: b.high, low: b.low, close: b.close })));

    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: "volume",
      priceFormat: { type: "volume" },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    volume.setData(
      bars.map((b) => ({
        time: b.date as Time,
        value: b.volume,
        color: b.close >= b.open ? "rgba(23,102,63,0.28)" : "rgba(180,35,24,0.28)",
      })),
    );

    const overlay = { lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false };
    if (active.has("sma20"))
      chart.addSeries(LineSeries, { ...overlay, color: C.ink, lineWidth: 1, lineStyle: LineStyle.Solid }).setData(toLine(computed.sma20));
    if (active.has("sma50"))
      chart.addSeries(LineSeries, { ...overlay, color: C.ink, lineWidth: 2, lineStyle: LineStyle.Dashed }).setData(toLine(computed.sma50));
    if (active.has("sma200"))
      chart.addSeries(LineSeries, { ...overlay, color: C.ink, lineWidth: 2, lineStyle: LineStyle.Dotted }).setData(toLine(computed.sma200));
    if (active.has("bb")) {
      const bandOpts = { ...overlay, color: C.band, lineWidth: 1 as const };
      chart.addSeries(LineSeries, bandOpts).setData(toLine(computed.bb.upper));
      chart.addSeries(LineSeries, { ...bandOpts, lineStyle: LineStyle.SparseDotted }).setData(toLine(computed.bb.middle));
      chart.addSeries(LineSeries, bandOpts).setData(toLine(computed.bb.lower));
    }

    let pane = 0;
    if (active.has("rsi")) {
      pane += 1;
      const rsiSeries = chart.addSeries(
        LineSeries,
        { color: C.ink, lineWidth: 1, priceLineVisible: false, priceFormat: { type: "price", precision: 0, minMove: 1 } },
        pane,
      );
      rsiSeries.setData(toLine(computed.rsi));
      rsiSeries.createPriceLine({ price: 70, color: C.down, lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true, title: "70" });
      rsiSeries.createPriceLine({ price: 30, color: C.up, lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true, title: "30" });
    }
    if (active.has("macd")) {
      pane += 1;
      const { macd: line, signal, histogram } = computed.macd;
      chart
        .addSeries(
          HistogramSeries,
          { priceLineVisible: false, lastValueVisible: false },
          pane,
        )
        .setData(
          histogram.flatMap((v, i) =>
            v === null ? [] : [{ time: bars[i].date as Time, value: v, color: v >= 0 ? "rgba(23,102,63,0.45)" : "rgba(180,35,24,0.45)" }],
          ),
        );
      chart.addSeries(LineSeries, { color: C.ink, lineWidth: 1, priceLineVisible: false }, pane).setData(toLine(line));
      chart
        .addSeries(LineSeries, { color: C.inkSoft, lineWidth: 1, lineStyle: LineStyle.Dashed, priceLineVisible: false }, pane)
        .setData(toLine(signal));
    }
    const panes = chart.panes();
    panes[0]?.setStretchFactor(3);
    for (let i = 1; i < panes.length; i++) panes[i].setStretchFactor(1);

    if (active.has("levels")) {
      for (const l of levels) {
        if (l.kind !== "swingHigh" && l.kind !== "swingLow") continue;
        const low = l.kind === "swingLow";
        candles.createPriceLine({
          price: l.price,
          color: low ? C.up : C.down,
          lineStyle: LineStyle.Dashed,
          lineWidth: 1,
          axisLabelVisible: false,
          title: low ? `memantul ${l.touches}x` : `tertahan ${l.touches}x`,
        });
      }
    }

    seriesRef.current = { candles, volume };
    const pendingLive = liveBarRef.current;
    if (pendingLive) applyLiveBar(seriesRef.current, pendingLive);

    const last = pendingLive ? (pendingLive.time as string) : bars[bars.length - 1].date;
    const days = RANGES.find((r) => r.key === range)!.days;
    const from = addDays(last, -days);
    const firstVisible = bars.find((b) => b.date >= from)?.date ?? bars[0].date;
    chart.timeScale().setVisibleRange({ from: firstVisible as Time, to: last as Time });

    return () => {
      seriesRef.current = null;
      chart.remove();
    };
  }, [bars, computed, active, range, levels]);

  function toggle(key: IndicatorKey) {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  if (bars.length === 0) {
    return (
      <div className="border-y border-rule py-10">
        <p className="font-semibold">Belum ada data harga untuk {ticker}.</p>
        <p className="mt-1 text-sm text-ink-soft">Grafik muncul setelah data harian pertama tersimpan.</p>
      </div>
    );
  }

  const height = 340 + subPanes * 130;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Rentang waktu" className="flex flex-wrap gap-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={range === r.key}
              onClick={() => setRange(r.key)}
              className={`min-h-11 min-w-11 rounded-[3px] border px-2.5 text-sm font-semibold ${
                range === r.key ? "border-ink bg-ink text-paper" : "border-rule bg-surface hover:border-ink"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        role="img"
        aria-label={`Grafik candlestick dan volume ${ticker}, rentang ${RANGES.find((r) => r.key === range)!.label}`}
        className="mt-3 w-full border border-rule"
        style={{ height }}
      />
      <p className="mt-2 text-xs text-ink-soft">
        Grafik oleh{" "}
        <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className="link">
          TradingView Lightweight Charts
        </a>
        . Geser grafik ke kiri untuk melihat data lebih lama.
        {liveBar && " Candle terakhir memakai harga sementara hari ini dan belum masuk ke perhitungan indikator."}
      </p>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Indikator</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {INDICATORS.map((ind) => {
            const on = active.has(ind.key);
            return (
              <button
                key={ind.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(ind.key)}
                title={ind.hint}
                className={`inline-flex min-h-11 items-center gap-2 rounded-[3px] border px-3 text-sm ${
                  on ? "border-ink bg-surface font-semibold" : "border-rule text-ink-soft hover:border-ink hover:text-ink"
                }`}
              >
                <LineSample kind={ind.sample} on={on} />
                {ind.label}
                <span className="sr-only">{on ? "(aktif)" : "(nonaktif)"}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

/** Contoh gaya garis, supaya legenda tidak bergantung pada warna. */
function LineSample({ kind, on }: { kind: string; on: boolean }) {
  const stroke = on ? C.ink : C.inkSoft;
  const dash = kind === "dashed" ? "5 3" : kind === "dotted" ? "1.5 3" : undefined;
  if (kind === "levels") {
    return (
      <svg width="18" height="12" aria-hidden="true">
        <line x1="0" y1="3" x2="18" y2="3" stroke={on ? C.down : C.inkSoft} strokeDasharray="3 2" />
        <line x1="0" y1="9" x2="18" y2="9" stroke={on ? C.up : C.inkSoft} strokeDasharray="3 2" />
      </svg>
    );
  }
  if (kind === "panel") {
    return (
      <svg width="18" height="12" aria-hidden="true">
        <rect x="0.5" y="0.5" width="17" height="11" fill="none" stroke={stroke} />
        <polyline points="2,9 6,5 10,7 16,3" fill="none" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === "band") {
    return (
      <svg width="18" height="12" aria-hidden="true">
        <line x1="0" y1="2" x2="18" y2="2" stroke={on ? C.band : C.inkSoft} />
        <line x1="0" y1="10" x2="18" y2="10" stroke={on ? C.band : C.inkSoft} />
      </svg>
    );
  }
  return (
    <svg width="18" height="12" aria-hidden="true">
      <line x1="0" y1="6" x2="18" y2="6" stroke={stroke} strokeWidth={kind === "solid" ? 1.2 : 2} strokeDasharray={dash} />
    </svg>
  );
}
