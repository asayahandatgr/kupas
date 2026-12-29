"use client";

import { ColorType, createChart, LineSeries, LineStyle, type Time } from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { EquityPoint } from "@/lib/backtest/types";
import { formatCompact } from "@/lib/format";

export function EquityCurve({ points, label }: { points: EquityPoint[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || points.length === 0) return;
    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#fffdf8" },
        textColor: "#5b564b",
        fontFamily: getComputedStyle(document.body).fontFamily,
        fontSize: 12,
        attributionLogo: true,
      },
      grid: { vertLines: { color: "#efeadf" }, horzLines: { color: "#efeadf" } },
      rightPriceScale: { borderColor: "#ddd6c6" },
      timeScale: { borderColor: "#ddd6c6" },
      localization: { locale: "id-ID", priceFormatter: (p: number) => `Rp${formatCompact(p)}` },
      handleScroll: { vertTouchDrag: false },
    });
    chart
      .addSeries(LineSeries, { color: "#1d1b16", lineWidth: 2, priceLineVisible: false, title: "Strategi" })
      .setData(points.map((p) => ({ time: p.date as Time, value: p.value })));
    chart
      .addSeries(LineSeries, {
        color: "#5b564b",
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        title: "Beli lalu simpan",
      })
      .setData(points.map((p) => ({ time: p.date as Time, value: p.buyAndHold })));
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [points]);

  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Keterangan garis">
        <li className="inline-flex items-center gap-2">
          <svg width="22" height="10" aria-hidden="true">
            <line x1="0" y1="5" x2="22" y2="5" stroke="#1d1b16" strokeWidth="2" />
          </svg>
          Strategi
        </li>
        <li className="inline-flex items-center gap-2">
          <svg width="22" height="10" aria-hidden="true">
            <line x1="0" y1="5" x2="22" y2="5" stroke="#5b564b" strokeWidth="2" strokeDasharray="5 3" />
          </svg>
          Beli lalu simpan
        </li>
      </ul>
      <div ref={ref} role="img" aria-label={label} className="mt-2 h-[300px] w-full border border-rule sm:h-[360px]" />
    </div>
  );
}
