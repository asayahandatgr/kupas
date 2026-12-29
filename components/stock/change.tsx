import { direction, formatPct } from "@/lib/format";

/** Perubahan persen. Warna naik/turun selalu disertai tanda +/- supaya tidak bergantung warna. */
export function Change({ value, decimals = 2, className = "" }: { value: number | null; decimals?: number; className?: string }) {
  const dir = direction(value);
  const tone = dir === "up" ? "up" : dir === "down" ? "down" : "text-ink-soft";
  return <span className={`num ${tone} ${className}`}>{formatPct(value, decimals, true)}</span>;
}
