/** Penurunan terbesar dari puncak sebelumnya, dalam persen (0 atau negatif). */
export function maxDrawdownPct(values: readonly number[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const v of values) {
    if (v > peak) peak = v;
    if (peak > 0) {
      const dd = (v / peak - 1) * 100;
      if (dd < worst) worst = dd;
    }
  }
  return worst;
}

export function cagrPct(initial: number, final: number, startDate: string, endDate: string): number {
  const days = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000;
  if (days <= 0 || initial <= 0 || final <= 0) return 0;
  return (Math.pow(final / initial, 365.25 / days) - 1) * 100;
}

export function returnPct(initial: number, final: number): number {
  return (final / initial - 1) * 100;
}
