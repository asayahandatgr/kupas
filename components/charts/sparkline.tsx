import { formatRupiah } from "@/lib/format";

type Props = { values: number[]; width?: number; height?: number; label: string };

/** Grafik mini harga penutupan. SVG statis, tanpa JavaScript. */
export function Sparkline({ values, width = 96, height = 28, label }: Props) {
  if (values.length < 2) return <span className="text-ink-soft">–</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const points = values
    .map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`)
    .join(" ");
  const up = values[values.length - 1] >= values[0];
  const first = values[0];
  const last = values[values.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${label}: ${formatRupiah(first)} ke ${formatRupiah(last)} dalam 1 bulan`}
      className="block"
    >
      <polyline
        points={points}
        fill="none"
        stroke={up ? "var(--color-up)" : "var(--color-down)"}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
