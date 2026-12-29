/** Label pendidikan untuk RSI. Istilah teknis, bukan saran beli atau jual. */
export function rsiZone(rsi: number | null): string | null {
  if (rsi === null) return null;
  if (rsi >= 70) return "jenuh beli";
  if (rsi <= 30) return "jenuh jual";
  return null;
}
