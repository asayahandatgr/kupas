type Props = {
  values: number[];
  overlay?: (number | null)[];
  width?: number;
  height?: number;
  label: string;
};

/** Grafik garis statis (SVG) untuk cuplikan di landing page. Harga + garis rata-rata opsional. */
export function StaticLine({ values, overlay, width = 560, height = 180, label }: Props) {
  if (values.length < 2) return null;
  const all = [...values, ...((overlay ?? []).filter((v) => v !== null) as number[])];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const pad = 6;
  const x = (i: number) => (i / (values.length - 1)) * width;
  const y = (v: number) => height - pad - ((v - min) / span) * (height - pad * 2);
  const path = (series: (number | null)[]) =>
    series
      .map((v, i) => (v === null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
      .filter(Boolean)
      .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      className="block"
    >
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1="0" x2={width} y1={height * f} y2={height * f} stroke="#efeadf" strokeWidth="1" />
      ))}
      {overlay && (
        <polyline points={path(overlay)} fill="none" stroke="#5b564b" strokeWidth="1.5" strokeDasharray="5 3" vectorEffect="non-scaling-stroke" />
      )}
      <polyline points={path(values)} fill="none" stroke="#1d1b16" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
